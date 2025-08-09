require('dotenv').config();

const nodemailer = require('nodemailer');

// In biến môi trường để debug
console.log('EMAIL_HOST:', process.env.EMAIL_HOST);
console.log('EMAIL_PORT:', process.env.EMAIL_PORT);
console.log('EMAIL_USER:', process.env.EMAIL_USER);
console.log('EMAIL_PASS:', process.env.EMAIL_PASS ? '[HIDDEN]' : 'undefined');

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.EMAIL_PORT) || 587,
  secure: false, // true for 465, false for 587
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  logger: true, // Bật log chi tiết
  debug: true // Bật debug để xem quá trình kết nối
});

async function sendTestEmail() {
  try {
    const info = await transporter.sendMail({
      from: `"Your App" <${process.env.EMAIL_USER}>`,
      to: 'phamquocduong20031110@gmail.com', // Thay bằng email của bạn
      subject: 'Test Email from Nodemailer',
      text: 'This is a test email sent from Nodemailer!',
      html: '<p>This is a <b>test email</b> sent from Nodemailer!</p>'
    });
    console.log('Email sent:', info.messageId);
  } catch (err) {
    console.error('Error sending email:', err.message);
    console.error('Full error:', err);
  }
}

sendTestEmail();