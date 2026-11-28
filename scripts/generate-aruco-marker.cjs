/* Gera o marcador ArUco ID 0 em SVG, com o quadrado externo de 50 mm. */
const fs = require('node:fs');
const path = require('node:path');
const { AR } = require('js-aruco2');

const dictionary = new AR.Dictionary('ARUCO');
const blackSquareMm = 50;
// O SVG da biblioteca inclui uma célula de margem branca em cada lado.
const svgSizeMm = (blackSquareMm * (dictionary.markSize + 2) / dictionary.markSize).toFixed(6);
let svg = dictionary.generateSVG(0);
if (typeof svg !== 'string' || !svg.includes('<svg')) {
  throw new Error('A biblioteca não retornou um SVG válido para o marcador.');
}

svg = svg.replace(/<svg\b([^>]*)>/, (_match, attributes) => {
  const cleaned = attributes
    .replace(/\swidth=("[^"]*"|'[^']*')/i, '')
    .replace(/\sheight=("[^"]*"|'[^']*')/i, '');
  return `<svg${cleaned} width="${svgSizeMm}mm" height="${svgSizeMm}mm">`;
});

const output = path.resolve(__dirname, '../assets/aruco-marker-id0-50mm.svg');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${svg}\n`, 'utf8');
console.log(`Marcador criado: ${output}`);
console.log('Imprima em escala 100% e confirme que o quadrado preto externo mede 50 × 50 mm.');
