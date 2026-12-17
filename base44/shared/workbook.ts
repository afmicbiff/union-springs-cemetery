import ExcelJS from 'npm:exceljs@4.4.0';
import { Readable } from 'node:stream';
export async function workbookRows(buffer) {
 const book = new ExcelJS.Workbook();
 const bytes = new Uint8Array(buffer);
 if (bytes[0]===80 && bytes[1]===75) await book.xlsx.load(bytes);
 else if (bytes[0]===208 && bytes[1]===207) throw new Error('Save older Excel files as .xlsx first.');
 else await book.csv.read(Readable.from([bytes]),{map:v=>v});
 const rows=[];
 book.worksheets[0]?.eachRow(row=>{
   const cells=[];
   row.eachCell((cell,index)=>{
     const value=cell.formula ? cell.result : cell.value;
     cells[index-1]=value instanceof Date ? value.toISOString().slice(0,10) : typeof value==='object' ? cell.text : value;
   });
   rows.push(cells);
 });
 return rows;
}