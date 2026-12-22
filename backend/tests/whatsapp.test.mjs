import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizarTelefonoAR, renderMensaje, buildWhatsAppLink, esperaAleatoria, formatDuracion, tiempoRelativo,
} from '../../frontend/src/utils/whatsapp.js'

test('normalizarTelefonoAR: formatos internacionales', () => {
  assert.equal(normalizarTelefonoAR('+54 9 11 1234-5678'), '5491112345678')
  assert.equal(normalizarTelefonoAR('5491112345678'), '5491112345678')
  assert.equal(normalizarTelefonoAR('+54 11 1234 5678'), '5491112345678')
  assert.equal(normalizarTelefonoAR('0054 9 351 412-3456'), '5493514123456')
  assert.equal(normalizarTelefonoAR('+54 11 15 1234 5678'), '5491112345678')
})

test('normalizarTelefonoAR: formatos locales', () => {
  assert.equal(normalizarTelefonoAR('1112345678'), '5491112345678')
  assert.equal(normalizarTelefonoAR('11 1234-5678'), '5491112345678')
  assert.equal(normalizarTelefonoAR('351 4123456'), '5493514123456')
  assert.equal(normalizarTelefonoAR('0351 4123456'), '5493514123456')
  assert.equal(normalizarTelefonoAR(1112345678), '5491112345678')
})

test('normalizarTelefonoAR: quita el 15 después del código de área', () => {
  assert.equal(normalizarTelefonoAR('011 15 1234 5678'), '5491112345678')
  assert.equal(normalizarTelefonoAR('(0351) 15-412-3456'), '5493514123456')
  assert.equal(normalizarTelefonoAR('0351 15 123-4567'), '5493511234567')
  assert.equal(normalizarTelefonoAR('02954 15 12-3456'), '5492954123456')
  assert.equal(normalizarTelefonoAR('261 15 1234567'), '5492611234567')
})

test('normalizarTelefonoAR: inválidos devuelven null', () => {
  assert.equal(normalizarTelefonoAR(''), null)
  assert.equal(normalizarTelefonoAR(null), null)
  assert.equal(normalizarTelefonoAR(undefined), null)
  assert.equal(normalizarTelefonoAR('abc'), null)
  assert.equal(normalizarTelefonoAR('12345'), null)
  assert.equal(normalizarTelefonoAR('4123456'), null)
  assert.equal(normalizarTelefonoAR('11123456789012'), null)
  assert.equal(normalizarTelefonoAR('5555555555'), null)
})

test('renderMensaje: reemplaza variables conocidas', () => {
  const cliente = { nombre: '  María José Pérez ', puntos_vigentes: 12345, nivel: 'Oro' }
  assert.equal(
    renderMensaje('Hola {primer_nombre}! {nombre}, tenés {puntos} pts (nivel {nivel}).', cliente),
    'Hola María! María José Pérez, tenés 12.345 pts (nivel Oro).'
  )
})

test('renderMensaje: repite variables y deja las desconocidas', () => {
  assert.equal(renderMensaje('{nivel}-{nivel} {otra} {}', { nivel: 'Plata' }), 'Plata-Plata {otra} {}')
})

test('renderMensaje: valores faltantes', () => {
  assert.equal(renderMensaje('{nombre}|{primer_nombre}|{puntos}|{nivel}', {}), '||0|')
  assert.equal(renderMensaje('', { nombre: 'X' }), '')
  assert.equal(renderMensaje(null, null), '')
  assert.equal(renderMensaje('Hola {nombre}', null), 'Hola ')
})

test('buildWhatsAppLink: app y web', () => {
  assert.equal(buildWhatsAppLink('5491112345678', 'Hola & chau', 'app'),
    'whatsapp://send?phone=5491112345678&text=Hola%20%26%20chau')
  assert.equal(buildWhatsAppLink('5491112345678', 'Hola\nqué tal', 'web'),
    'https://wa.me/5491112345678?text=Hola%0Aqu%C3%A9%20tal')
})

test('esperaAleatoria: siempre dentro del rango', () => {
  assert.equal(esperaAleatoria(30, 60, () => 0), 30)
  assert.equal(esperaAleatoria(30, 60, () => 0.999999), 60)
  assert.equal(esperaAleatoria(60, 30, () => 0), 30)
  for (let i = 0; i < 200; i++) {
    const v = esperaAleatoria(30, 60)
    assert.ok(v >= 30 && v <= 60 && Number.isInteger(v))
  }
})

test('formatDuracion y tiempoRelativo', () => {
  assert.equal(formatDuracion(45), '45 s')
  assert.equal(formatDuracion(600), '10 min')
  assert.equal(formatDuracion(3900), '1 h 05 min')
  const ahora = new Date(2026, 11, 22, 10, 0)
  assert.equal(tiempoRelativo(new Date(2026, 11, 22, 8, 0), ahora), 'Hoy')
  assert.equal(tiempoRelativo(new Date(2026, 11, 21, 23, 0), ahora), 'Ayer')
  assert.equal(tiempoRelativo(new Date(2026, 11, 12, 9, 0), ahora), 'Hace 10 días')
  assert.equal(tiempoRelativo(new Date(2026, 5, 1), ahora), '01/06/26')
  assert.equal(tiempoRelativo(null, ahora), null)
  assert.equal(tiempoRelativo('basura', ahora), null)
})
