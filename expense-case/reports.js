(() => {
  const scriptLoads = new Map(), imageLoads = new Map();
  const dayText = entry => new Intl.DateTimeFormat('ru-RU',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'}).format(date(entry.week,entry.day));
  const table = (name,headers,rows,pdfRows=null) => ({name,headers,rows,pdfRows});
  const names = indices => indices.map(i=>categories[i]).join(', ');
  const pdfFormats = () => Promise.resolve().then(()=>loadScript('pdfmake.min.js')).then(()=>loadScript('pdfmake-fonts.js'));

  function loadScript(file) {
    if(!scriptLoads.has(file)) scriptLoads.set(file,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='vendor/'+file;
      script.onload=resolve;
      script.onerror=()=>{scriptLoads.delete(file);script.remove();reject(new Error('Ошибка загрузки формата'));};
      document.head.append(script);
    }));
    return scriptLoads.get(file);
  }

  function caseReport(item) {
    const entries=archiveEntries(item).slice().sort(byNewest), totals=ranks(entries);
    const assessment=caseAssessment(totals),top=assessment.leaders;
    const lastMarked=eligibleSuspects(item.finalSuspects ?? item.reports.at(-1).version);
    const weeksBySuspect=archiveSuspectWeeks(item),marked=Object.keys(weeksBySuspect).map(Number);
    const visible=[...new Set([
      ...Array.from({length:item.categoryCount ?? defaultCategories.length},(_,i)=>i).filter(categoryVisible),
      ...totals.map(row=>row.i),...marked,...(Number.isInteger(item.culprit)?[item.culprit]:[]),...item.links.flatMap(link=>[link.a,link.b])
    ])];
    const reports=item.reports.filter(record=>weeklyResult(record)!==null);
    const hits=reports.filter(record=>weeklyResult(record)).length;
    return {
      title:caseTitle(item.number,item.start ?? item.reports[0].week),
      board:{visible,links:item.links,top,marked,totals,archived:true,weeksBySuspect},
      tables:[
        table('Итог дела',['Показатель','Значение'],[
          ['Расходы за всё дело',sum(entries)],
          ['Виновный за всё дело',assessment.unresolved?coldCaseText:names(top) || 'Нет расходов'],
          ['Версия детектива',item.finalSuspects===undefined?(Number.isInteger(item.culprit) && item.culprit!==state.unknownSuspect?categories[item.culprit]:'Не выбрана'):names(lastMarked) || 'Не выбрана'],
          ['Итог последней недели',assessment.unresolved?coldCaseText:weeklyResult(item.reports.at(-1))===true?'Подозреваемый заключён под стражу, дело передано в суд.':weeklyResult(item.reports.at(-1))===false?'Подозреваемый не пойман.':lastMarked.length?'Недостаточно данных':'Подозреваемые не выбраны'],
          ['Версий угадано',hits],['Версий проверено',reports.length]
        ]),
        table('Подозреваемые',['Категория','Расходы, ₽','Недели под подозрением','Виновный'],visible.map(i=>[
          categories[i],totals.find(row=>row.i===i)?.total ?? 0,(weeksBySuspect[i] ?? []).join(', '),top.includes(i)?'Да':''
        ])),
        table('Связи на доске',['Первый портрет','Второй портрет','Заметка'],item.links.map(link=>[categories[link.a],categories[link.b],link.note])),
        table('Версии по неделям',['Неделя','Версия детектива','Лидер недели','Результат'],item.reports.map(record=>[
          weekLabel(record.week),names(eligibleSuspects(record.version)),names(record.leaders.map(row=>row.i)),
          weeklyResult(record)===true?'Угадано':weeklyResult(record)===false?'Не угадано':eligibleSuspects(record.version).length?'Нет данных':'Без версии'
        ])),
        table('Расходы по неделям',['Неделя','Категория','Расходы, ₽'],item.reports.flatMap(record=>record.list.map(row=>[
          weekLabel(record.week),categories[row.i],row.total
        ]))),
        table('Улики',['Дата','Время','Категория','Счёт','Заметка','Расход, ₽'],entries.map(entry=>[
          dayText(entry),entry.time ?? '',categories[entry.cat],accounts[entry.account].name,entry.note,entry.amount
        ]),entries.map(entry=>[
          dayText(entry)+(entry.time?' '+entry.time:''),categories[entry.cat]+' · '+accounts[entry.account].name,entry.note,entry.amount
        ]))
      ]
    };
  }

  function budgetReport(index) {
    const match=entry=>index===null || entry.account===index;
    const movements=[
      ...state.entries.filter(entry=>!entry.transferFee && match(entry)).map(entry=>({...entry,type:'Расход',signed:-entry.amount,detail:categories[entry.cat]+(entry.note?' · '+entry.note:'')})),
      ...(state.income ?? []).filter(match).map(entry=>({...entry,type:'Доход',signed:entry.amount,detail:entry.note})),
      ...(state.accountAdjustments ?? []).filter(match).map(entry=>({...entry,type:'Корректировка остатка',signed:entry.amount})),
      ...state.transfers.filter(entry=>index===null || entry.from===index || entry.to===index).map(entry=>({
        ...entry,type:'Перевод',account:entry.from,to:entry.to,signed:entry.amount,fee:entry.fee || 0
      })),
      ...(state.debtMoves ?? []).filter(match).map(entry=>{
        const debt=state.debts[entry.debt];
        return {...entry,type:entry.action==='pay'?'Погашение':debtTypes[debt.type],detail:debt.name,
          signed:entry.account===null?entry.amount:debtDirection(debt,entry.action)*entry.amount};
      })
    ].sort(byNewest);
    const totals=balances(), obligations=debtTotals();
    const accountName=move=>accounts[move.account]?.name ?? 'Без движения по счетам';
    const targetName=move=>accounts[move.to]?.name ?? '';
    const tables=[
      table('Остатки',['Счёт','Начальный остаток, ₽','Текущий остаток, ₽'],accounts.flatMap((account,i)=>
        accountVisible(i) && (index===null || index===i) ? [[account.name,account.opening,totals[i]]] : [])),
      table('Операции',['Дата','Время','Операция','Счёт','Счёт получателя','Детали','Сумма, ₽','Комиссия, ₽'],movements.map(move=>[
        dayText(move),move.time ?? '',move.type,accountName(move),targetName(move),move.detail ?? '',move.signed,move.fee ?? ''
      ]),movements.map(move=>[
        dayText(move)+(move.time?' '+move.time:''),move.type+' · '+accountName(move)+(move.to!==undefined?' → '+targetName(move):''),
        [move.detail,move.fee?'Комиссия '+money(move.fee):''].filter(Boolean).join(' · '),move.signed
      ]))
    ];
    if(index===null) tables.push(
      table('Итоги долгов',['Показатель','Сумма, ₽'],[['Я должен',obligations.owed],['Мне должны',obligations.due]]),
      table('Кредиты и долги',['Тип','Название','Непогашенный остаток, ₽'],(state.debts ?? []).map((debt,i)=>[debtTypes[debt.type],debt.name,debtBalance(i)]))
    );
    return {title:index===null?'Бюджет · все счета':'Бюджет · '+accounts[index].name,tables};
  }

  function weekReport(record,archive=null) {
    const entries=(archive?archiveEntries(archive):state.entries).filter(entry=>entry.week===record.week).slice().sort(byNewest);
    const totals=ranks(entries), marked=eligibleSuspects(record.version), result=weeklyResult(record);
    const visible=categoryIndices();
    return {
      title:caseTitle(archive?.number??state.number,archive?.start??archive?.reports[0].week??state.start)+' · '+weekLabel(record.week),
      board:{visible,links:archive?.links??state.links,top:[],marked,totals},
      tables:[
        table('Итоги недели',['Показатель','Значение'],[
          ['Неделя',weekLabel(record.week)],['Расходы, ₽',sum(entries)],
          ['Версия детектива',names(marked)],['Больше всего расходов',names(record.leaders.map(row=>row.i))],
          ['Результат',result===true?'Угадано':result===false?'Не угадано':marked.length?'Нет данных':'Без версии']
        ]),
        table('Категории',['Категория','Расходы, ₽'],totals.map(row=>[categories[row.i],row.total])),
        table('Улики',['Дата','Время','Категория','Счёт','Заметка','Расход, ₽'],entries.map(entry=>[
          dayText(entry),entry.time ?? '',categories[entry.cat],accounts[entry.account]?.name ?? '',entry.note ?? '',entry.amount
        ]),entries.map(entry=>[
          dayText(entry)+(entry.time?' '+entry.time:''),categories[entry.cat]+' · '+(accounts[entry.account]?.name ?? ''),entry.note ?? '',entry.amount
        ])),
        table('Текущие связи на доске',['Первый портрет','Второй портрет','Заметка'],state.links.map(link=>[categories[link.a],categories[link.b],link.note ?? '']))
      ]
    };
  }

  function loadPortraitSheet(file) {
    if(!imageLoads.has(file)) imageLoads.set(file,new Promise((resolve,reject)=>{
      const source=new Image();
      source.onload=()=>resolve(source);
      source.onerror=()=>{imageLoads.delete(file);reject(new Error('Портреты недоступны'));};
      source.src=file;
    }));
    return imageLoads.get(file);
  }

  function boardImage(board) {
    return Promise.all(portraitSheets.map(sheet=>loadPortraitSheet(sheet.file))).then(async images=>{
      if(board.weeksBySuspect)await document.fonts.load('700 18px CaseHandwriting','Подозреваемая');
      const columns=6, cell=164, photo=135, left=28, top=30;
      const canvas=document.createElement('canvas');
      canvas.width=left*2+columns*cell;
      canvas.height=top*2+Math.ceil(board.visible.length/columns)*192;
      const ctx=canvas.getContext('2d'), pins=new Map(), paper=ctx.createLinearGradient(0,0,canvas.width,canvas.height);
      paper.addColorStop(0,'#f1e2c8');paper.addColorStop(1,'#d7bd99');
      ctx.fillStyle=paper;ctx.fillRect(0,0,canvas.width,canvas.height);
      board.visible.forEach((id,i)=>{
        const x=left+(i%columns)*cell+7,y=top+Math.floor(i/columns)*192;
        const slot=portraitSlot(id),group=portraitSheets.findLastIndex(sheet=>slot>=sheet.start);
        const sheet=portraitSheets[group],image=images[group],cellIndex=slot-sheet.start;
        const sx=image.width/sheet.columns,sy=image.height/(sheet.rows ?? 2);
        ctx.fillStyle='#75533a';ctx.fillRect(x-5,y-5,photo+10,photo+44);
        ctx.fillStyle='#ead4ad';ctx.fillRect(x,y,photo,photo+34);
        ctx.drawImage(image,(cellIndex%sheet.columns)*sx,Math.floor(cellIndex/sheet.columns)*sy,sx,sy,x,y,photo,photo);
        ctx.fillStyle='#38291f';ctx.font='bold 14px sans-serif';ctx.textAlign='center';
        ctx.fillText(categories[id],x+photo/2,y+photo+15,photo-7);
        ctx.font='13px sans-serif';
        ctx.fillText(money(board.totals.find(row=>row.i===id)?.total ?? 0),x+photo/2,y+photo+29,photo-7);
        if(board.marked.includes(id) && board.weeksBySuspect){
          ctx.save();ctx.translate(x+photo*.56,y+photo*.78);ctx.rotate(-.20);ctx.textAlign='center';ctx.globalAlpha=.88;
          ctx.font='700 18px CaseHandwriting, cursive';ctx.fillStyle='#701e38';ctx.strokeStyle='#000';ctx.lineWidth=.5;
          const label=portraitChoices.female.includes(slot)?'Подозреваемая':'Подозреваемый';
          ctx.strokeText(label,0,0,photo*.92);ctx.fillText(label,0,0,photo*.92);
          ctx.beginPath();ctx.moveTo(-photo*.40,3);ctx.lineTo(photo*.40,3);ctx.strokeStyle='#701e38';ctx.lineWidth=1.5;ctx.stroke();
          ctx.font='700 14px CaseHandwriting, cursive';ctx.fillStyle='#17603d';ctx.fillText('Недели: '+board.weeksBySuspect[id].join(', '),0,17,photo*.92);ctx.restore();
        }else if(board.marked.includes(id)){
          ctx.strokeStyle='#701e38';ctx.lineWidth=5;ctx.beginPath();
          ctx.ellipse(x+photo/2,y+photo/2,photo*.51,photo*.53,-.13,0,Math.PI*2);ctx.stroke();
        }
        if(board.top.includes(id)){
          ctx.strokeStyle='#a51e26';ctx.lineWidth=8;ctx.lineCap='round';ctx.beginPath();
          ctx.moveTo(x+12,y+15);ctx.lineTo(x+photo-12,y+photo-15);
          ctx.moveTo(x+photo-15,y+12);ctx.lineTo(x+15,y+photo-12);ctx.stroke();
        }
        pins.set(id,[x+photo/2,y-2]);
      });
      ctx.strokeStyle='#963938';ctx.lineWidth=2;ctx.beginPath();
      for(const {a,b} of board.links) if(pins.has(a) && pins.has(b)){
        ctx.moveTo(...pins.get(a));ctx.lineTo(...pins.get(b));
      }
      ctx.stroke();
      ctx.fillStyle='#812f32';
      for(const [x,y] of pins.values()){
        ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();
      }
      return canvas.toDataURL('image/jpeg',.91);
    });
  }

  async function pdfReport(report) {
    await pdfFormats();
    const content=[];
    for (const [i,section] of report.sections.entries()) {
      content.push({text:section.title,style:'title',...(i?{pageBreak:'before'}:{})});
      if(section.board) {
        content.push({image:await boardImage(section.board),fit:[515,480],alignment:'center',margin:[0,0,0,6]});
        content.push({text:section.board.archived?'Надпись показывает подозреваемых и номера недель с начала дела. Красный крест — виновный за всё дело.':'Бордовый круг — версия детектива. Показаны текущие связи на доске.',style:'muted'});
      }
      for(const item of section.tables){
        content.push({text:item.name,style:'heading',headlineLevel:1});
        if(!item.rows.length){content.push({text:'Нет записей',style:'muted'});continue;}
        const headers=item.pdfRows?['Дата и время','Операция / категория и счёт','Детали','₽']:item.headers;
        const view=item.pdfRows ?? item.rows;
        const body=[headers.map(text=>({text,style:'tableHead'})),...view.map(row=>row.map((value,col)=>
          typeof value==='number'?{text:money(value),alignment:col===0?'left':'right'}:{text:String(value ?? '')}
        ))];
        content.push({table:{headerRows:1,dontBreakRows:true,widths:headers.map((_,col)=>item.pdfRows?(col===0?78:col===3?62:'*'):'*'),body},
          layout:{fillColor:row=>row===0?'#ead9c2':row%2?'#f8f2e7':null,hLineWidth:()=>.4,vLineWidth:()=>0,hLineColor:()=>'#e0d2c0'}});
      }
    }
    const document={
      info:{title:report.title},content,pageSize:'A4',pageMargins:[39,45,39,39],
      header:{text:'Дело о расходах · Доклад капитану',margin:[39,18,39,0],color:'#812f32',fontSize:9},
      footer:(page,count)=>({text:page+' / '+count,alignment:'right',margin:[39,10,39,0],fontSize:9,color:'#66594c'}),
      defaultStyle:{font:'Roboto',fontSize:9,color:'#2a241e'},
      styles:{title:{bold:true,fontSize:21,margin:[0,0,0,12]},heading:{bold:true,fontSize:13,margin:[0,13,0,6]},
        muted:{color:'#66594c',fontSize:9,margin:[0,0,0,6]},tableHead:{bold:true,color:'#63323a'}}
    };
    return new Promise((resolve,reject)=>{
      try { window.pdfMake.createPdf(document).getBlob(resolve); } catch(error) { reject(error); }
    });
  }

  async function excelReport(report) {
    await loadScript('exceljs.min.js');
    const workbook=new window.ExcelJS.Workbook();
    workbook.title=report.title;
    for(const [i,section] of report.sections.entries()){
      for(const item of section.tables){
        const label=(report.sections.length>1 ? (i+1)+' · ' : '')+item.name;
        const sheet=workbook.addWorksheet(label.slice(0,31),{views:[{state:'frozen',ySplit:1}]});
        sheet.addRow(item.headers);
        sheet.addRows(item.rows);
        const heading=sheet.getRow(1);
        heading.font={bold:true,color:{argb:'FF542734'}};
        heading.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFEAD9C2'}};
        sheet.autoFilter={from:{row:1,column:1},to:{row:1,column:item.headers.length}};
        item.headers.forEach((label,column)=>{
          const storage=sheet.getColumn(column+1);
          const length=item.rows.reduce((max,row)=>Math.max(max,String(row[column] ?? '').length),label.length);
          storage.width=Math.min(43,Math.max(14,length+3));
          storage.alignment={vertical:'top',wrapText:true};
          if(label.includes('₽'))storage.numFmt='#,##0.00;[Red]-#,##0.00';
        });
      }
    }
    return workbook.xlsx.writeBuffer();
  }

  function reportFor(action,index) {
    if(action==='export-week' || action==='export-weeks') {
      const archive=activeArchive();
      const records=(archive?.reports??state.history).filter(record=>action==='export-weeks' || record.week===index);
      return {title:action==='export-weeks'?'Завершённые недели дела № '+state.number:'Неделя · '+weekLabel(index),filename:action==='export-weeks'?'doklad-nedeli':'doklad-nedelya-'+dateKey(index,0),sections:records.map(record=>weekReport(record,archive))};
    }
    if(action==='export-case'){
      const item=activeArchive();
      return item?{title:'Доклад по делу № '+item.number,filename:'doklad-delo-'+item.number,sections:[caseReport(item)]}:null;
    }
    if(action==='export-archive')return {title:'Архив расследований',filename:'doklad-arhiv',sections:state.archive.map(caseReport)};
    const scope=action==='export-account'?index:null,section=budgetReport(scope);
    return {title:section.title,filename:scope===null?'doklad-byudzhet':'doklad-schet-'+(scope+1),sections:[section]};
  }

  function showReportFormats(report) {
    if(!report?.sections.length)return;
    open('Сделать доклад капитану','<p>'+escape(report.title)+'</p><div class="report-format-options"><button class="outline" type="button" data-report-format="pdf">PDF<small>Оформленный доклад'+(report.sections[0].board?' с доской и нитками':'')+'</small></button><button class="outline" type="button" data-report-format="xlsx">Excel<small>Таблицы с данными</small></button></div><p class="muted" id="report-status" role="status"></p>');
    const status=$('#report-status'),choices=[...document.querySelectorAll('[data-report-format]')];
    for(const choice of choices) choice.addEventListener('click',async ()=>{
      const pdf=choice.dataset.reportFormat==='pdf';
      choices.forEach(button=>button.disabled=true);
      status.textContent='Готовим доклад…';
      try {
        const data=await (pdf?pdfReport(report):excelReport(report));
        const saved=await saveExportFile(data,pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',report.filename+(pdf?'.pdf':'.xlsx'));
        if(saved)career.exported(report.filename);
        status.textContent=saved?'Доклад сохранён.':'Сохранение отменено.';
      } catch(error) {
        console.error(error);
        status.textContent='Не удалось подготовить доклад. Попробуй ещё раз.';
      } finally {
        choices.forEach(button=>button.disabled=false);
      }
    });
  }

  function activeCaseReport(scope,week) {
    const records=Array.from({length:state.week-state.start+1},(_,i)=>{
      const w=state.start+i;
      return w===state.week?reportData():state.history.find(record=>record.week===w) ?? reportData(w,[]);
    });
    if(scope!=='case') {
      const selected=scope==='current'?state.week:week;
      const record=records.find(item=>item.week===selected);
      return record?{title:'Неделя · '+weekLabel(selected),filename:'doklad-nedelya-'+dateKey(selected,0),sections:[weekReport(record)]}:null;
    }
    const entries=state.entries.filter(entry=>entry.week>=state.start && entry.week<=state.week);
    const totals=ranks(entries);
    const summary={title:caseTitle(state.number,state.start)+' · текущее расследование',
      board:{visible:categoryIndices(),links:state.links,top:[],marked:eligibleSuspects(state.version?.cats ?? state.version?.cat),totals},
      tables:[table('Итог дела',['Показатель','Значение'],[['Период',weekLabel(state.start)+' — '+weekLabel(state.week)],['Расходы за всё дело, ₽',sum(entries)],['Статус','Расследование продолжается']]),
        table('Категории',['Категория','Расходы, ₽'],totals.map(row=>[categories[row.i],row.total])),
        table('Текущие связи на доске',['Первый портрет','Второй портрет','Заметка'],state.links.map(link=>[categories[link.a],categories[link.b],link.note ?? '']))]};
    return {title:'Текущее дело № '+state.number,filename:'doklad-delo-'+state.number,sections:[summary,...records.map(record=>weekReport(record))]};
  }

  document.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-action]');
    if(!trigger)return;
    const [action,value]=trigger.dataset.action.split(':');
    if(action==='active-case-report') {
      const weeks=Array.from({length:state.week-state.start+1},(_,i)=>{const w=state.start+i;return '<option value="'+w+'"'+(w===state.week?' selected':'')+'>'+weekLabel(w)+'</option>';}).join('');
      open('Доклад капитану','<form class="form"><label class="field">Что включить в доклад<select name="scope"><option value="current">Текущая неделя</option><option value="case">Всё дело</option><option value="week">Выбрать неделю</option></select></label><label class="field" id="report-week-choice" hidden>Неделя расследования<select name="week">'+weeks+'</select></label><p class="muted">Доклад сохраняется на устройство. Данные текущей недели могут измениться.</p><button class="primary" type="submit">Выбрать формат</button></form>',data=>showReportFormats(activeCaseReport(data.get('scope'),Number(data.get('week')))));
      const form=$('#modal form');
      form.elements.scope.addEventListener('change',()=>{document.getElementById('report-week-choice').hidden=form.elements.scope.value!=='week';});
      return;
    }
    if(!['export-case','export-archive','export-budget','export-account','export-week','export-weeks'].includes(action))return;
    showReportFormats(reportFor(action,Number(value)));
  });
})();
