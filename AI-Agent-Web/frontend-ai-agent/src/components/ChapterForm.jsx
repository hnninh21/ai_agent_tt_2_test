import React, { useState } from 'react';
import axios from '../api/axiosClient';
import { FaSpinner } from 'react-icons/fa';
import '../styles/ChapterForm.css';

export default function ChapterForm({ subjectId, onSubmitSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    content: '',
    file: null
  });
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const validTypes = ['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/pdf', 'text/plain'];
      if (!validTypes.includes(file.type)) {
        setError('Chỉ chấp nhận file doc, docx, pdf, txt!');
        return;
      }
      setFormData({ ...formData, file });

      // Preview file content
      const reader = new FileReader();
      reader.onload = (event) => {
        setPreview(event.target.result.substring(0, 500) + '...'); // Preview first 500 chars
      };
      if (file.type === 'text/plain') {
        reader.readAsText(file);
      } else if (file.type === 'application/pdf') {
        // Basic PDF preview (text extraction requires pdf.js, here just note)
        setPreview('PDF file selected. Preview not supported in client-side.');
      } else {
        // Doc/Docx preview (requires mammoth.js, here just note)
        setPreview('Doc/Docx file selected. Preview not supported in client-side.');
      }
      setError('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    const formDataToSend = new FormData();
    formDataToSend.append('name', formData.name);
    formDataToSend.append('content', formData.content);
    if (formData.file) formDataToSend.append('file', formData.file);

    try {
      await axios.post(`/subjects/${subjectId}/chapters`, formDataToSend, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSuccess('Thêm chương thành công!');
      setFormData({ name: '', content: '', file: null });
      setPreview('');
      if (onSubmitSuccess) onSubmitSuccess();
    } catch (err) {
      setError('Thêm chương thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chapter-form-container">
      <div className="chapter-form-card">
        <h2 className="chapter-form-title">Thêm Chương</h2>
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}
        <form onSubmit={handleSubmit} className="chapter-form">
          <div className="form-group">
            <label className="form-label">Tên Chương</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Nhập tên chương"
              className="form-input"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Nội Dung</label>
            <textarea
              name="content"
              value={formData.content}
              onChange={handleChange}
              placeholder="Nhập nội dung chương"
              className="form-input textarea-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Tải File Lên (doc, docx, pdf, txt)</label>
            <input
              type="file"
              name="file"
              onChange={handleFileChange}
              className="form-input file-input"
              accept=".doc,.docx,.pdf,.txt"
            />
          </div>
          {preview && (
            <div className="preview-section">
              <h3 className="preview-title">Preview Nội Dung</h3>
              <pre className="preview-content">{preview}</pre>
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="chapter-form-button"
          >
            {loading ? <FaSpinner className="spinner" /> : null}
            Thêm Chương
          </button>
        </form>
      </div>
    </div>
  );
}