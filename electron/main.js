const {app,BrowserWindow}=require('electron'),path=require('path');
app.whenReady().then(()=>{const w=new BrowserWindow({width:1280,height:800,backgroundColor:'#07060d',autoHideMenuBar:true});w.loadFile(path.join(__dirname,'../dist/index.html'))});
app.on('window-all-closed',()=>app.quit());
