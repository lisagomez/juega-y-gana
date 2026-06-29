const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../db/database');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin caracteres ambiguos (0/O, 1/I/L)
const PASS_ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomFrom(alphabet, length) {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return out;
}

// username: prefijo BIRD- + 4 chars aleatorios + 1 número. Único e irrepetible en DB.
function generateUsername() {
  const exists = db.prepare('SELECT 1 FROM users WHERE username = ?');
  let username;
  let attempts = 0;
  do {
    username = `BIRD-${randomFrom(ALPHABET, 4)}${crypto.randomInt(0, 10)}`;
    attempts++;
    if (attempts > 50) throw new Error('No se pudo generar un username único');
  } while (exists.get(username));
  return username;
}

// password: 8 chars alfanuméricos (texto plano — se devuelve para mostrar/enviar)
function generatePassword() {
  return randomFrom(PASS_ALPHABET, 8);
}

// Genera un par de credenciales nuevo. Devuelve username, password (plano) y hash.
function generateCredentials() {
  const username = generateUsername();
  const password = generatePassword();
  const hash = bcrypt.hashSync(password, 10);
  return { username, password, hash };
}

module.exports = { generateUsername, generatePassword, generateCredentials };
