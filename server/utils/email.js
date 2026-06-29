const nodemailer = require('nodemailer');

// Transporter de Gmail. Si las credenciales no son válidas, el envío fallará
// pero NO debe tumbar el flujo de registro (lo manejamos con try/catch).
let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
  return transporter;
}

function credentialsHtml(name, gameTitle, credentials) {
  const rows = credentials
    .map(
      (c, i) => `
      <tr>
        <td style="padding:8px 12px;border:1px solid #2a2a3a;">Boleto ${i + 1}</td>
        <td style="padding:8px 12px;border:1px solid #2a2a3a;font-family:monospace;color:#7C6CF8;"><b>${c.username}</b></td>
        <td style="padding:8px 12px;border:1px solid #2a2a3a;font-family:monospace;color:#FFD700;"><b>${c.password}</b></td>
      </tr>`
    )
    .join('');

  return `
  <div style="background:#0a0a0f;color:#e8e8f0;font-family:Arial,sans-serif;padding:24px;border-radius:12px;">
    <h2 style="color:#7C6CF8;margin-top:0;">🐦 Juega y Gana</h2>
    <p>Hola <b>${name}</b>, tu pago fue confirmado. ¡Ya estás dentro!</p>
    <p>Torneo: <b>${gameTitle}</b></p>
    <p>Estas son tus credenciales (cada boleto es único e irrepetible):</p>
    <table style="border-collapse:collapse;margin:12px 0;">
      <tr style="background:#12121a;">
        <th style="padding:8px 12px;border:1px solid #2a2a3a;text-align:left;">#</th>
        <th style="padding:8px 12px;border:1px solid #2a2a3a;text-align:left;">Usuario</th>
        <th style="padding:8px 12px;border:1px solid #2a2a3a;text-align:left;">Contraseña</th>
      </tr>
      ${rows}
    </table>
    <p style="color:#9a9ab0;font-size:13px;">Guarda esta información. La necesitarás para ingresar y jugar cuando el torneo esté EN VIVO. Tienes <b>una sola oportunidad</b> de jugar.</p>
  </div>`;
}

// Envía las credenciales. Devuelve { sent: bool, error }.
async function sendCredentialsEmail(to, name, gameTitle, credentials) {
  try {
    await getTransporter().sendMail({
      from: `"Juega y Gana" <${process.env.EMAIL_USER}>`,
      to,
      subject: '🐦 Tus credenciales — Juega y Gana',
      html: credentialsHtml(name, gameTitle, credentials),
    });
    return { sent: true };
  } catch (err) {
    console.error('⚠️  No se pudo enviar el email de credenciales:', err.message);
    return { sent: false, error: err.message };
  }
}

module.exports = { sendCredentialsEmail };
