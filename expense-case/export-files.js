const saveExportFile=(()=>{
  let request=null;
  window.onNativeExportResult=(token,status)=>{
    if(request?.token!==token)return;
    const pending=request;
    request=null;
    if(status==='error')pending.reject(new Error('Ошибка сохранения файла'));
    else pending.resolve(status==='saved');
  };

  return async (data,type,filename)=>{
    const blob=data instanceof Blob?data:new Blob([data],{type});
    if(!window.NativeFiles){
      const url=URL.createObjectURL(blob),anchor=document.createElement('a');
      anchor.href=url;anchor.download=filename;
      document.body.append(anchor);anchor.click();anchor.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      return true;
    }

    if(request)throw new Error('Уже сохраняется файл');
    const token=crypto.randomUUID();
    if(!window.NativeFiles.start(token,filename,type))throw new Error('Файл недоступен');
    try {
      const chunkSize=96*1024;
      for(let offset=0;offset<blob.size;offset+=chunkSize){
        const bytes=new Uint8Array(await blob.slice(offset,offset+chunkSize).arrayBuffer());
        let binary='';
        for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
        if(!window.NativeFiles.append(token,btoa(binary)))throw new Error('Не удалось записать файл');
      }
      return await new Promise((resolve,reject)=>{
        request={token,resolve,reject};
        if(!window.NativeFiles.finish(token)){
          request=null;
          reject(new Error('Не удалось открыть сохранение файла'));
        }
      });
    } catch(error) {
      window.NativeFiles.cancel(token);
      throw error;
    }
  };
})();
