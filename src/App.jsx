import { useState, useRef, useEffect } from 'react'
import { useFileUpload } from './hooks/useGcsUpload'
import './App.css'

function App() {
  const [files, setFiles] = useState([])
  const [isDragging, setIsDragging] = useState(false)
  const [uploadMode, setUploadMode] = useState('files') // 'files' or 'folder'
  const [uploadStatus, setUploadStatus] = useState({}) // { fileKey: 'uploading' | 'success' | 'error' }
  const [uploadProgress, setUploadProgress] = useState({}) // { fileKey: uploadedUrl }
  const [isUploading, setIsUploading] = useState(false)
  const [trainingJob, setTrainingJob] = useState(null) // { jobId: string, status: string, error?: string }
  const [isStartingTraining, setIsStartingTraining] = useState(false)
  
  // Generate a unique key for each file
  const getFileKey = (file, index) => {
    return file.webkitRelativePath || `${file.name}-${file.size}-${index}`
  }
  const fileInputRef = useRef(null)
  const folderInputRef = useRef(null)
  const trainingJobStatusRef = useRef(null)
  const uploadFile = useFileUpload()

  // Scroll to training job status when it appears
  useEffect(() => {
    if (trainingJob || isStartingTraining) {
      // Small delay to ensure DOM is updated
      setTimeout(() => {
        trainingJobStatusRef.current?.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'end' 
        })
      }, 100)
    }
  }, [trainingJob, isStartingTraining])

  const handleFileSelect = (selectedFiles) => {
    const fileArray = Array.from(selectedFiles)
    setFiles((prevFiles) => [...prevFiles, ...fileArray])
  }

  const handleFileInputChange = (e) => {
    if (e.target.files) {
      handleFileSelect(e.target.files)
    }
  }

  const handleFolderInputChange = (e) => {
    if (e.target.files) {
      handleFileSelect(e.target.files)
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files) {
      handleFileSelect(e.dataTransfer.files)
    }
  }

  const handleRemoveFile = (index) => {
    const fileToRemove = files[index]
    const fileKey = getFileKey(fileToRemove, index)
    
    setFiles((prevFiles) => prevFiles.filter((_, i) => i !== index))
    // Clean up upload status for removed file
    setUploadStatus((prev) => {
      const newStatus = { ...prev }
      delete newStatus[fileKey]
      return newStatus
    })
    setUploadProgress((prev) => {
      const newProgress = { ...prev }
      delete newProgress[fileKey]
      return newProgress
    })
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  const handleUpload = async () => {
    if (files.length === 0) return

    setIsUploading(true)
    const uploadedFiles = [] // Collect successfully uploaded files
    
    const uploadPromises = files.map(async (file, index) => {
      const fileKey = getFileKey(file, index)
      try {
        setUploadStatus((prev) => ({ ...prev, [fileKey]: 'uploading' }))
        
        // Use the file's relative path if it's from a folder, otherwise use the filename
        const filename = file.webkitRelativePath || file.name
        
        const fileUrl = await uploadFile(filename, file)
        
        if (fileUrl) {
          setUploadStatus((prev) => ({ ...prev, [fileKey]: 'success' }))
          setUploadProgress((prev) => ({ ...prev, [fileKey]: fileUrl }))
          uploadedFiles.push(fileUrl) // Collect the URL immediately
        } else {
          setUploadStatus((prev) => ({ ...prev, [fileKey]: 'error' }))
        }
      } catch (error) {
        console.error(`Error uploading file ${file.name}:`, error)
        setUploadStatus((prev) => ({ ...prev, [fileKey]: 'error' }))
      }
    })

    await Promise.all(uploadPromises)
    setIsUploading(false)
    
    console.log("uploadedFiles", uploadedFiles);
    
    if (uploadedFiles.length === 0) {
      console.warn("No files were successfully uploaded");
      return;
    }
    
    // Kick off new ML training job with list of uploaded files
    const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
    
    setIsStartingTraining(true)
    setTrainingJob(null) // Clear previous training job status
    
    try {
      const response = await fetch(`${apiUrl}/train-model`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ file_path_list: uploadedFiles }),
      })

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Training job failed:", response.status, errorData);
        setTrainingJob({
          jobId: null,
          status: 'error',
          error: `Training job failed: ${response.status} ${JSON.stringify(errorData)}`
        })
        setIsStartingTraining(false)
        return
      }

      const data = await response.json();
      console.log("Training job started:", data);
      
      // Extract job ID from response (could be job_id, jobId, id, etc.)
      const jobId = data.job_id || data.jobId || data.id || data.job_id || 'Unknown'
      
      setTrainingJob({
        jobId: jobId,
        status: 'started',
        error: null
      })
      setIsStartingTraining(false)
    } catch (error) {
      console.error("Error starting training job:", error);
      setTrainingJob({
        jobId: null,
        status: 'error',
        error: error.message || 'Failed to start training job'
      })
      setIsStartingTraining(false)
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'uploading':
        return '⏳'
      case 'success':
        return '✅'
      case 'error':
        return '❌'
      default:
        return ''
    }
  }

  return (
    <div className="App">
      <header className="App-header">
        <h1>Controlla Test UI</h1>
        <p>Train your model by uploading source data files</p>
        
        <div className="card upload-container">
          <div className="upload-mode-toggle">
            <button
              className={`mode-button ${uploadMode === 'files' ? 'active' : ''}`}
              onClick={() => setUploadMode('files')}
            >
              📄 Files
            </button>
            <button
              className={`mode-button ${uploadMode === 'folder' ? 'active' : ''}`}
              onClick={() => setUploadMode('folder')}
            >
              📁 Folder
            </button>
          </div>

          <div
            className={`upload-area ${isDragging ? 'dragging' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => {
              if (uploadMode === 'folder') {
                folderInputRef.current?.click()
              } else {
                fileInputRef.current?.click()
              }
            }}
          >
            <div className="upload-icon">{uploadMode === 'folder' ? '📂' : '📁'}</div>
            <p className="upload-text">
              {uploadMode === 'folder' ? (
                <>Drag and drop a folder here, or <span className="upload-link">click to select folder</span></>
              ) : (
                <>Drag and drop files here, or <span className="upload-link">click to browse</span></>
              )}
            </p>
            <p className="upload-hint">
              {uploadMode === 'folder' 
                ? 'Select a folder to upload all files within it'
                : 'Supports multiple files'
              }
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileInputChange}
              className="file-input"
              style={{ display: 'none' }}
            />
            <input
              ref={folderInputRef}
              type="file"
              webkitdirectory=""
              multiple
              onChange={handleFolderInputChange}
              className="file-input"
              style={{ display: 'none' }}
            />
          </div>

          {files.length > 0 && (
            <div className="files-list">
              <h3>Selected Files ({files.length})</h3>
              {files.map((file, index) => {
                const fileKey = getFileKey(file, index)
                const status = uploadStatus[fileKey]
                const progress = uploadProgress[fileKey]
                return (
                  <div key={fileKey} className={`file-item ${status ? `status-${status}` : ''}`}>
                    <div className="file-info">
                      <span className="file-name" title={file.webkitRelativePath || file.name}>
                        {getStatusIcon(status)} {file.webkitRelativePath || file.name}
                      </span>
                      <span className="file-size">{formatFileSize(file.size)}</span>
                      {progress && (
                        <a 
                          href={progress} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="file-url"
                        >
                          View uploaded file
                        </a>
                      )}
                    </div>
                    {!status && (
                      <button
                        className="remove-button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleRemoveFile(index)
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                )
              })}
              <div className="upload-actions">
                <button
                  className="upload-button"
                  onClick={handleUpload}
                  disabled={isUploading || isStartingTraining || files.length === 0}
                >
                  {isUploading ? 'Uploading...' : isStartingTraining ? 'Starting Training...' : `Upload ${files.length} File${files.length !== 1 ? 's' : ''}`}
                </button>
                <button
                  className="clear-all-button"
                  onClick={() => {
                    setFiles([])
                    setUploadStatus({})
                    setUploadProgress({})
                    setTrainingJob(null)
                  }}
                  disabled={isUploading || isStartingTraining}
                >
                  Clear All
                </button>
              </div>
            </div>
          )}

          {/* Training Job Status */}
          {(trainingJob || isStartingTraining) && (
            <div className="training-job-status" ref={trainingJobStatusRef}>
              <h3>Training Job Status</h3>
              {isStartingTraining && (
                <div className="job-status-item status-loading">
                  <span className="status-icon">⏳</span>
                  <span className="status-text">Starting training job...</span>
                </div>
              )}
              {trainingJob && trainingJob.status === 'started' && (
                <div className="job-status-item status-success">
                  <span className="status-icon">✅</span>
                  <div className="status-content">
                    <span className="status-text">Training job started successfully!</span>
                    <div className="job-id">
                      <strong>Job ID:</strong> <code>{trainingJob.jobId}</code>
                    </div>
                  </div>
                </div>
              )}
              {trainingJob && trainingJob.status === 'error' && (
                <div className="job-status-item status-error">
                  <span className="status-icon">❌</span>
                  <div className="status-content">
                    <span className="status-text">Failed to start training job</span>
                    {trainingJob.error && (
                      <div className="error-message">{trainingJob.error}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>
    </div>
  )
}

export default App
