from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]/'public'
GAMES=[dict(id='dynasty',name='決戰王朝',kind='即時戰略',device='適合電腦，鍵盤加滑鼠',note='雲端存檔，畫面旁可以開密技。',c='#8e2f22'),dict(id='richman',name='小燕子決戰大富翁',kind='大富翁',device='電腦、手機',note='雲端存檔，換裝置接著玩。',c='#1d7f8c'),dict(id='richman3',name='大富翁3',kind='大富翁',device='電腦、手機',note='台北、台灣、大陸三張地圖，存檔只留在這台裝置。',c='#2f6b3f'),dict(id='o2jam',name='O2Jam',kind='節奏遊戲',device='適合電腦，要用鍵盤',note='七鍵下落式，也能讀 BMS 與 DJMAX 譜面。',c='#1b3478'),dict(id='mbattle',name='M Battle',kind='方塊對戰',device='手機、電腦',note='單人挑戰 AI，或用房號跟朋友連線。',c='#cf6a43')]
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
 def do_GET(self):
  if self.path=='/api/state':
   body=json.dumps({'ok':True,'games':GAMES},ensure_ascii=False).encode();self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
  elif self.path.startswith('/go/'):
   self.send_response(200);self.send_header('Content-Type','text/plain; charset=utf-8');self.end_headers();self.wfile.write('本地預覽：正式站才會執行遊戲轉址。'.encode())
  else:super().do_GET()
if __name__=='__main__':ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()
