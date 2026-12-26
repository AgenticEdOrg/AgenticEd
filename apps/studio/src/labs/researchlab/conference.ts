import { strToU8, zipSync } from 'fflate';
import type { Paper } from './paper';

const review = ['Evidence checks','Method review','Author review'];
export function manuscript(paper: Paper) {
  return Object.entries(paper).filter(([key]) => !review.includes(key));
}

function escapeXml(value: string) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

const page = '<w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:bottom="1440" w:left="900" w:right="900" w:header="360" w:footer="360" w:gutter="0"/>';
const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
function paragraph(text: string, size: number, centered = false, bold = false, heading = false) {
  return '<w:p><w:pPr>' + (heading ? '<w:keepNext/>' : '') +
    '<w:spacing w:before="' + (heading ? 120 : 0) + '" w:after="60" w:line="240" w:lineRule="auto"/><w:jc w:val="' +
    (centered ? 'center' : 'both') + '"/>' + (heading ? '<w:outlineLvl w:val="0"/>' : '') +
    '</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>' +
    (bold ? '<w:b/>' : '') + '<w:sz w:val="' + size + '"/></w:rPr><w:t xml:space="preserve">' +
    escapeXml(text) + '</w:t></w:r></w:p>';
}

export function wordFile(paper: Paper) {
  const parts = [paragraph(paper.Title,48,true), paragraph('DRAFT FOR REVIEW',18,true,true),
    '<w:p><w:pPr><w:sectPr>' + page + '<w:cols w:num="1"/></w:sectPr></w:pPr></w:p>'];
  const numerals = 'I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX'.split(' ');
  let i = 0;
  for (const [key, text] of manuscript(paper)) {
    if (key === 'Title') continue;
    if (key === 'Abstract' || key === 'Keywords') {
      parts.push(paragraph(key + '—' + text,18,false,true));
      continue;
    }
    const ref = key === 'References';
    parts.push(paragraph((ref ? '' : numerals[i++] + '. ') + key.toUpperCase(),20,true,false,true));
    for (const line of text.split(/\n+/).filter(Boolean)) parts.push(paragraph(line,ref ? 16 : 20));
  }
  parts.push('<w:sectPr><w:type w:val="continuous"/>' + page + '<w:cols w:num="2" w:space="360"/></w:sectPr>');
  const document = '<w:document xmlns:w="' + ns + '"><w:body>' + parts.join('') + '</w:body></w:document>';
  return zipSync({
    '[Content_Types].xml':strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels':strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml':strToU8(document)
  });
}
