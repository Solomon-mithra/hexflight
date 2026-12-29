// Avoid a second temporary JavaScript array for every byte in a 36 MB GLB.
export function embeddedModel(data) {
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data).buffer
 const bytes=atob(data)
 const view=new Uint8Array(bytes.length)
 for(let i=0;i<bytes.length;i++)view[i]=bytes.charCodeAt(i)
 return view.buffer
}
