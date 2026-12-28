async function runChecks(send,emit){
  const check=async (title,method,path,body,token,expected,test,describe)=>{
    const start=Date.now();
    const {status,data}=await send(method,path,body,token);
    const ok=status===expected&&test(data);
    emit({title,method,path,status,ok,elapsed:Date.now()-start,note:ok?describe(data):'Cần kiểm tra lại'});
    if(!ok)throw Object.assign(new Error('Check failed'),{status});
    return data;
  };
  await check('Docker và Flask','GET','/health/ready',null,null,200,d=>d.mode==='demo'&&d.status==='ready',()=> 'Dữ liệu mẫu đã sẵn sàng');
  await check('Chặn truy cập khi chưa đăng nhập','GET','/api/chatbot/favorites-for-route',null,null,401,()=>true,()=> '401 đúng như dự kiến');
  const login=await check('Đăng nhập bằng An','POST','/api/demo/login',{account:'an'},null,200,d=>d.user?.uid==='an'&&d.token?.startsWith('demo-'),()=> 'Phiên dùng thử của An');
  const a=login.token;
  await check('Danh sách quán','POST','/api/search',{query:''},a,200,d=>d.places?.length===6,()=> '6 quán mẫu');
  await check('Tìm “pho” không dấu','POST','/api/search',{query:'pho'},a,200,d=>d.places?.length===2&&d.places.some(p=>p.id===1&&p.name==='Phở Mây')&&d.places.some(p=>p.id===5&&p.name==='Phở Gừng'),d=>d.places.map(p=>p.name).join(' · '));
  const fav=await check('Quán yêu thích của An','GET','/api/chatbot/favorites-for-route',null,a,200,d=>d.favorites?.length===3,d=>d.favorites.map(x=>x.name).join(' → '));
  const ids=fav.favorites.map(x=>x.id);
  await check('Gợi ý món ăn','POST','/api/chat',{message:'Gợi ý tuyến ăn uống mẫu'},a,200,d=>d.bot_response?.includes(fav.favorites[0].name),()=> 'Dùng gợi ý mẫu từ danh sách yêu thích');
  await check('Từ chối tuyến chỉ có 1 quán','POST','/api/chatbot/create-route',{restaurant_ids:ids.slice(0,1)},a,400,()=>true,()=> '400 đúng như dự kiến');
  await check('Tạo lộ trình 3 điểm','POST','/api/chatbot/create-route',{restaurant_ids:ids},a,200,d=>d.route_status==="complete"&&d.missing_segments===0&&d.total_segments===2&&d.total_stops===3&&d.route_coordinates?.length===5&&d.route?.every((p,i)=>p.id===ids[i]),d=>d.route.map(p=>p.name).join(' → '));
  const second=await check('Đổi sang Bình','POST','/api/demo/login',{account:'binh'},null,200,d=>d.user?.uid==='binh'&&d.token!==a,()=> 'Phiên dùng thử khác An');
  await check('Tách danh sách của hai người','GET','/api/chatbot/favorites-for-route',null,second.token,200,d=>d.favorites?.length===3&&d.favorites.every(p=>!ids.includes(p.id)),d=>d.favorites.map(x=>x.name).join(' · '));
}

module.exports={runChecks};
