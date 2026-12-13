export const owners = {member:'Member',employee:'Employee',vendor:'Vendor',invoice:'VendorInvoice',deceased:'Deceased',reservation:'NewPlotReservation',bylaw:'BylawDocument'};
export const fieldFor = source => source==='reservation'?'signed_documents':'documents';
export const keyFor = d => d.id || d.file_uri || d.url;
export const labelFor = r => r.company_name || r.requester_name || r.invoice_number || [r.first_name,r.last_name].filter(Boolean).join(' ') || r.name || r.id;
export function docsFor(source,r){
 if(source==='bylaw')return [r];
 const docs = r[fieldFor(source)] || [];
 if(source==='invoice' && r.file_uri && !docs.some(d=>d.file_uri===r.file_uri))return [...docs,{name:'Original invoice',file_uri:r.file_uri,legacy:true}];
 return docs;
}