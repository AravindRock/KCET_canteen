# Installing on phones

Installing needs HTTPS or localhost. `http://192.168.x.x` from a phone is neither, so no install option appears (login also fails there).

Android Chrome, over USB: enable USB debugging, run `npm run dev`, open chrome://inspect/#devices on the laptop, Port forwarding: 5173 -> localhost:5173 (use the port the terminal shows), then open http://localhost:5173 on the phone.

iPhone: needs the app served over trusted HTTPS, then Safari > Share > Add to Home Screen. USB forwarding above does not work for iPhone.

Other browsers vary and some offer no install. Offline use is limited. Push notifications are not implemented.
