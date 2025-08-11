import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, UploadCloud, RotateCcw } from 'lucide-react';

const App = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [processedRecords, setProcessedRecords] = useState([]);
  const [unclearImages, setUnclearImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // State for zoomable image
  const [zoomLevel, setZoomLevel] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const imageContainerRef = useRef(null);

   
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionStatus, setActionStatus] = useState(null); 

  // Combine all records for navigation
  const allRecords = [...processedRecords, ...unclearImages];
  const totalImages = allRecords.length;
  const currentRecord = allRecords[currentImageIndex];

  // Reset zoom and position when image changes
  useEffect(() => {
    setZoomLevel(1);
    setPosition({ x: 0, y: 0 });
  }, [currentImageIndex]);

  // Handles file selection
  const handleFileChange = (event) => {
    setSelectedFile(event.target.files[0]);
    setError('');
  };

  // Handles API call to the backend
  const handleFileUpload = async (event) => {
    event.preventDefault();
    if (!selectedFile) {
      setError('Please select a file to upload.');
      return;
    }

    setLoading(true);
    setError('');
    setActionStatus(null);  

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const response = await fetch('http://127.0.0.1:5000/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const result = await response.json();
      setProcessedRecords(result.processed_records);
      setUnclearImages(result.unclear_images);
      setCurrentImageIndex(0); 
      
    } catch (err) {
      console.error('Error:', err);
      setError('Network error: Failed to fetch. Please ensure your Flask server is running.');
    } finally {
      setLoading(false);
    }
  };

  // Navigation handlers
  const handleNextImage = () => {
    setCurrentImageIndex((prevIndex) => (prevIndex + 1) % totalImages);
  };

  const handlePreviousImage = () => {
    setCurrentImageIndex((prevIndex) => (prevIndex - 1 + totalImages) % totalImages);
  };
  
  const handleJumpToImage = (index) => {
    setCurrentImageIndex(index);
  }

  // Zoom and drag handlers
  const handleWheel = (e) => {
    e.preventDefault();
    const scaleFactor = 1.1;
    const newZoomLevel = e.deltaY > 0 ? Math.max(1, zoomLevel / scaleFactor) : Math.min(5, zoomLevel * scaleFactor);
    setZoomLevel(newZoomLevel);
  };

  const handleMouseDown = (e) => {
    if (zoomLevel > 1) {
      e.preventDefault();
      setIsDragging(true);
      dragStart.current = {
        x: e.clientX - position.x,
        y: e.clientY - position.y
      };
    }
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    e.preventDefault();
    const container = imageContainerRef.current;
    if (!container) return;
    
    const imageWidth = container.clientWidth * zoomLevel;
    const imageHeight = container.clientHeight * zoomLevel;
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;

    const newX = e.clientX - dragStart.current.x;
    const newY = e.clientY - dragStart.current.y;

    // Boundary check to prevent dragging too far
    const max_x = Math.max(0, (imageWidth - containerWidth) / 2);
    const max_y = Math.max(0, (imageHeight - containerHeight) / 2);
    
    const limitedX = Math.max(-max_x, Math.min(max_x, newX));
    const limitedY = Math.max(-max_y, Math.min(max_y, newY));

    setPosition({ x: limitedX, y: limitedY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const resetZoom = () => {
    setZoomLevel(1);
    setPosition({ x: 0, y: 0 });
  };

  // --- Manual Approval Workflow Handlers ---
  const handleApprove = async () => {
    if (!currentRecord) return;
    setLoading(true);
    try {
  
      const response = await fetch('http://127.0.0.1:5000/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recordId: currentRecord.id }),
      });

      if (!response.ok) {
        throw new Error('Failed to approve image');
      }

      setActionStatus('approved');
      console.log('Image approved:', currentRecord.id);
      
    } catch (err) {
      console.error('Approval Error:', err);
      setActionStatus('error');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = () => {
    setIsModalOpen(true);
  };

  const handleReasonChange = (event) => {
    setRejectionReason(event.target.value);
  };

  const handleReasonSubmit = async (event) => {
    event.preventDefault();
    if (!currentRecord) return;
    setLoading(true);
    setIsModalOpen(false);

    try {
  
      const response = await fetch('http://127.0.0.1:5000/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recordId: currentRecord.id, reason: rejectionReason }),
      });

      if (!response.ok) {
        throw new Error('Failed to reject image');
      }

      setActionStatus('rejected');
      console.log('Image rejected:', currentRecord.id, 'Reason:', rejectionReason);
      
    } catch (err) {
      console.error('Rejection Error:', err);
      setActionStatus('error');
    } finally {
      setLoading(false);
      setRejectionReason(''); 
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setRejectionReason('');
  };
  // --- End of Approval Workflow Handlers ---


  // Effect to handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'ArrowRight') {
        setCurrentImageIndex((prevIndex) => (prevIndex + 1) % totalImages);
      } else if (event.key === 'ArrowLeft') {
        setCurrentImageIndex((prevIndex) => (prevIndex - 1 + totalImages) % totalImages);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [totalImages]);


  // Determine the color for the speed indicator
  const getSpeedColor = (alleged, limit) => {
    if (alleged > limit * 1.2) return 'bg-red-500'; // Excessive speed (20% over)
    if (alleged > limit * 1.05) return 'bg-yellow-500'; // Moderate speed (5% over)
    return 'bg-green-500'; // Within limit
  };
  
  const renderMetadata = (record) => {
    if (!record) return null;
    const infringement = record.processCameraFileRequest.Infringement;
    
    // Convert base64 data to a valid image URL
    const fullImageSrc = `data:image/jpeg;base64,${infringement.VehImage}`;
    const croppedImageSrc = `data:image/jpeg;base64,${infringement.CroppedPlateImageBase64}`;
    
    const allegedSpeed = parseInt(infringement.alleged_speed, 10);
    const speedLimit = parseInt(infringement.speed_limit, 10);
    const speedColor = getSpeedColor(allegedSpeed, speedLimit);
    
    return (
      <div className="flex flex-col md:flex-row gap-6">
        {/* Main Image Viewer Section */}
        <div ref={imageContainerRef}
            className="md:w-3/4 bg-gray-900 rounded-xl overflow-hidden shadow-xl flex items-center justify-center p-4 relative"
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            style={{ cursor: zoomLevel > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default' }}>
          
          <img
            src={fullImageSrc}
            alt="Full Vehicle"
            className="max-h-full max-w-full rounded-lg"
            style={{
              transform: `scale(${zoomLevel}) translate(${position.x / zoomLevel}px, ${position.y / zoomLevel}px)`,
              transition: isDragging ? 'none' : 'transform 0.1s ease-out'
            }}
          />
          {zoomLevel > 1 && (
            <div className="absolute top-4 right-4 flex space-x-2">
                <button
                  onClick={resetZoom}
                  className="p-2 rounded-full bg-gray-700 text-indigo-400 hover:bg-gray-600 transition-colors duration-200"
                  title="Reset Zoom"
                >
                  <RotateCcw size={20} />
                </button>
            </div>
          )}
        </div>

        {/* Metadata Sidebar */}
        <div className="md:w-1/4 bg-gray-800 text-gray-100 p-6 rounded-xl shadow-xl flex flex-col space-y-6">
          <h2 className="text-2xl font-bold text-indigo-400">Metadata</h2>
          
          {/* Cropped Plate Image */}
          <div className="flex flex-col items-center p-4 bg-gray-700 rounded-lg shadow-inner">
            <h3 className="font-semibold text-lg">Cropped Plate</h3>
            <img src={croppedImageSrc} alt="Cropped Plate" className="mt-2 w-full h-32 object-contain rounded" />
          </div>

          {/* Key Details */}
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-sm">Record ID:</span>
              <span className="text-base text-gray-300">{infringement.RefN || 'N/A'}</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-sm">Plate:</span>
              <span className="text-base text-gray-300">JX44CJGP</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-sm">Location:</span>
              <span className="text-base text-gray-300">{infringement.StreetNameA || 'N/A'}</span>
            </div>
          </div>
          
          {/* Speed Comparison */}
          <div className="flex items-center justify-between p-4 bg-gray-700 rounded-lg shadow-inner">
            <div>
              <p className="text-xs font-medium text-gray-400">Alleged Speed</p>
              <p className="text-2xl font-extrabold">{allegedSpeed || 'N/A'} <span className="text-sm font-normal text-gray-400">km/h</span></p>
            </div>
            <div className={`p-2 rounded-full ${speedColor} transition-colors duration-300`}>
              <p className="text-xs font-medium text-gray-100">Limit</p>
              <p className="text-xl font-bold text-gray-100">{speedLimit || 'N/A'} <span className="text-sm">km/h</span></p>
            </div>
          </div>

           
          <div className="flex flex-col space-y-2">
            <span className="text-sm font-semibold text-indigo-400">Officer Details</span>
            <span className="text-xs text-gray-400">ID: {record.processCameraFileRequest.Officer.InfrastructureN || 'N/A'}</span>
            <span className="text-xs text-gray-400">Name: {record.processCameraFileRequest.Officer.Name || 'N/A'}</span>
          </div>

           
          <div className="mt-6 flex justify-around space-x-4">
              <button
                  onClick={handleApprove}
                  disabled={loading}
                  className="flex-1 bg-green-600 text-white font-bold py-2 px-4 rounded-full hover:bg-green-700 transition duration-300 disabled:bg-gray-600 disabled:cursor-not-allowed"
              >
                  Approve
              </button>
              <button
                  onClick={handleReject}
                  disabled={loading}
                  className="flex-1 bg-red-600 text-white font-bold py-2 px-4 rounded-full hover:bg-red-700 transition duration-300 disabled:bg-gray-600 disabled:cursor-not-allowed"
              >
                  Reject
              </button>
          </div>
          {actionStatus === 'approved' && <p className="text-center text-green-400 mt-2">Approved!</p>}
          {actionStatus === 'rejected' && <p className="text-center text-red-400 mt-2">Rejected!</p>}

        </div>
      </div>
    );
  };

  // Main render function
  return (
    <div className="min-h-screen bg-gray-950 p-8 flex flex-col items-center font-sans text-gray-100">
      <div className="max-w-7xl w-full">
        <h1 className="text-4xl font-extrabold text-center text-indigo-400 mb-8 tracking-wider">Number Plate Processing Viewer</h1>

        {/* Upload Form Section */}
        <div className="bg-gray-800 p-8 rounded-xl shadow-2xl mb-8">
          <form onSubmit={handleFileUpload} className="space-y-4 flex items-center justify-center flex-col md:flex-row md:space-x-4 md:space-y-0">
            <label className="flex-grow w-full md:w-auto">
              <input
                type="file"
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 transition duration-300"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full md:w-auto bg-indigo-600 text-white font-bold py-3 px-8 rounded-full hover:bg-indigo-700 transition duration-300 transform hover:scale-105 disabled:bg-gray-600 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <UploadCloud size={20} />
                  <span>Upload & Process</span>
                </>
              )}
            </button>
          </form>
        </div>

        {error && (
          <div className="p-4 bg-red-800 text-red-200 rounded-lg text-center mb-8">{error}</div>
        )}

        {totalImages > 0 && (
          <>
            <div className="mb-6 flex justify-between items-center w-full">
              <span className="text-sm font-medium text-gray-400">
                Viewing Image {currentImageIndex + 1} of {totalImages}
              </span>
              <div className="flex items-center space-x-2">
                <button
                  onClick={handlePreviousImage}
                  className="p-2 bg-gray-700 text-indigo-400 rounded-full hover:bg-gray-600 transition-colors duration-200 disabled:opacity-50"
                  disabled={totalImages <= 1}
                >
                  <ChevronLeft size={24} />
                </button>
                <button
                  onClick={handleNextImage}
                  className="p-2 bg-gray-700 text-indigo-400 rounded-full hover:bg-gray-600 transition-colors duration-200 disabled:opacity-50"
                  disabled={totalImages <= 1}
                >
                  <ChevronRight size={24} />
                </button>
              </div>
            </div>

           
            {currentRecord && renderMetadata(currentRecord)}
          </>
        )}

        
        {totalImages > 0 && (
            <div className="mt-8 flex flex-wrap justify-center gap-2 max-w-full overflow-x-auto p-4 bg-gray-800 rounded-xl shadow-inner">
                {allRecords.map((record, index) => (
                    <div
                        key={index}
                        onClick={() => handleJumpToImage(index)}
                        className={`cursor-pointer w-20 h-16 rounded-md overflow-hidden border-2 transition-transform duration-200 hover:scale-105 ${
                            index === currentImageIndex ? 'border-indigo-400' : 'border-transparent'
                        }`}
                        title={record.processCameraFileRequest.Infringement.RefN || `Image ${index + 1}`}
                    >
                        <img
                            src={`data:image/jpeg;base64,${record.processCameraFileRequest.Infringement.CroppedPlateImageBase64}`}
                            alt={`Thumbnail ${index + 1}`}
                            className="w-full h-full object-cover"
                        />
                    </div>
                ))}
            </div>
        )}

         
        {isModalOpen && (
            <div className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center p-4">
                <div className="bg-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-md">
                    <h2 className="text-xl font-bold text-indigo-400 mb-4">Reject Image</h2>
                    <form onSubmit={handleReasonSubmit} className="space-y-4">
                        <label className="block text-sm font-medium text-gray-300">Reason for Rejection (Optional)</label>
                        <textarea
                            value={rejectionReason}
                            onChange={handleReasonChange}
                            placeholder="e.g., Unclear plate, vehicle not in frame..."
                            className="w-full p-3 bg-gray-700 rounded-lg border border-gray-600 text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                            rows="4"
                        ></textarea>
                        <div className="flex justify-end space-x-4">
                            <button
                                type="button"
                                onClick={closeModal}
                                className="px-6 py-2 rounded-full text-gray-300 border border-gray-600 hover:bg-gray-700 transition duration-300"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="px-6 py-2 rounded-full bg-red-600 text-white font-bold hover:bg-red-700 transition duration-300 disabled:bg-gray-600 disabled:cursor-not-allowed"
                            >
                                Confirm Rejection
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};

export default App;
