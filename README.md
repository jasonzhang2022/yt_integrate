# Introduction 

Basic flow to demonstrate how app cloud use YT V3 Data API


# Step
1. install nvm and node (you can follow Gemini instruction)
1. Create a Cloud project
   1. Enable 'YouTube v3 Data API'
   1. Create an OAuth client ID
      1. Authorized Javascript origin: http://localhost:5173
      1. Authorized redirect URIs: http://localhost:5173/auth/google/callback. 
      1. Write down client id and client secret
   1. Config OAuth conent screen-> Audience
      1. Publishing status:test
      1. Add a new Test User you will use for testing
1. Clone this repo
1. Create  a local .env which has two variables.

```
CLIENT_ID=the value above 
CLIENT_SECRET= the value above
```
1. npm install
2. npm run dev



# run prod server
 1. Go to project directory and pull latest code: git pull

2. Build the production bundle: npm run build

3. Restart PM2 with updated build and environment: pm2 restart yt-app --update-env

4. Clear old logs and verify status: pm2 flush; pm2 list

5 after reboot: pm2 startup 
