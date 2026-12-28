const fs=require('fs'),path=require('path');
let html=fs.readFileSync('ExamTrainerWeb/index.html','utf8');
html=html.replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+fs.readFileSync('ExamTrainerWeb/style.css','utf8')+'</style>');
html=html.replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>'+fs.readFileSync(path.join('ExamTrainerWeb',src),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>');
fs.writeFileSync('ExamTrainer.html',html);
console.log('Built standalone ExamTrainer.html with local document readers.');
