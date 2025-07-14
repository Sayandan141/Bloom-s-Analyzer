@echo off
echo Starting Backend...
start cmd /k "cd /d C:\Users\rik12\Desktop\NLP_Final_Year\flask && python flask_backend.py"


echo Starting Frontend...
start cmd /k "cd /d C:\Users\rik12\Desktop\NLP_Final_Year\nlp-app && npm start"


exit