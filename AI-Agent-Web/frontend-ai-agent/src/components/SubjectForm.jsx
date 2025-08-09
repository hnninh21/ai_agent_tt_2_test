import React, { useState } from 'react';
import axios from '../api/axiosClient';
import { FaSpinner } from 'react-icons/fa';
import '../styles/SubjectForm.css';

export default function SubjectForm({ onSubmitSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    startDate: '',
    endDate: '',
    file: null
  });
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
    formDataToSend.append('startDate', formData.startDate);
    formDataToSend.append('endDate', formData.endDate);
    if (formData.file) formDataToSend.append('file', formData.file);

    try {
      await axios.post('/subjects/create', formDataToSend, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSuccess('Tạo môn học thành công!');
      setFormData({ name: '', startDate: '', endDate: '', file: null });
      if (onSubmitSuccess) onSubmitSuccess();
    } catch (err) {
      setError('Tạo môn học thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="subject-form-container">
      <div className="subject-form-card">
        <h2 className="subject-form-title">Thêm Môn Học</h2>
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}
        <form onSubmit={handleSubmit} className="subject-form">
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Tên Môn Học</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Nhập tên môn học"
                className="form-input"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Ngày Bắt Đầu</label>
              <input
                type="date"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                className="form-input"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Ngày Kết Thúc</label>
              <input
                type="date"
                name="endDate"
                value={formData.endDate}
                onChange={handleChange}
                className="form-input"
              />
            </div>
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
          <button
            type="submit"
            disabled={loading}
            className="subject-form-button"
          >
            {loading ? <FaSpinner className="spinner" /> : null}
            Tạo Môn Học
          </button>
        </form>
      </div>
    </div>
  );
}