# SafeCircle

HackIgnite 1.0 · PS04 · Personal emergency SOS and trusted responder coordination

**Simulation only.** Nothing here contacts a person, dispatch service or phone network. Use fictional information. Keep the app visible while demonstrating timers.

## Run

Use Node.js 22 or newer with npm. Open a terminal in the folder containing this README and run

```sh
npm install
npm run dev
```

Open [the app](http://localhost:3000) and [the responder](http://localhost:3000/?role=responder) in two tabs of the same browser profile. If Next selects another port, use the address it prints for both tabs. The **Demo → Open responder tab** shortcut automatically uses the correct origin. The online satellite view requests tiles from Esri for the fictional Bengaluru demo area. The illustrated layer runs locally. No backend or API keys are required for the demo.

## Two-minute judge walkthrough

| Time | Action | Expected result |
|---|---|---|
| 0:00–0:15 | Select **Use demo number**, check the demo consent box, tap **Send OTP** and verify **123456**. Show the simulated GPS, battery and verified contacts. Open **Demo → Open responder tab**. | Ananya Rao has four contacts, blood group B+ and three completed example alerts. |
| 0:15–0:25 | Select Mom in the responder tab. Choose **Arm audio** if sound is appropriate. Return to the first tab and close the drawer. | The responder is waiting for a level 1 alert. |
| 0:25–0:40 | Tap SOS once. Enter the sample PIN **1234** and press **Cancel SOS** before five seconds. Then hold SOS for three seconds. | The first countdown cancels. The second action creates one simulated incident immediately. |
| 0:40–1:00 | Switch to Mom. Press **Acknowledge**, **On my way**, and **Navigate**. | The first tab shows Mom’s status, time and ETA. Escalation stops. The position updates every three seconds. |
| 1:00–1:15 | In Mom’s tab select **Remote SMS ping → WHERE ARE YOU**. In the first tab select **I’m safe**. | A simulated SMS reply shows permitted readings. Resolution clears the responder view. |
| 1:15–1:45 | Choose **Demo → No response**. Leave the new alert unacknowledged. Use **Demo → Skip interval** twice, reopening the drawer each time. | Friend receives level 2, followed by Neighbour and simulated volunteer/service notification at level 3. |
| 1:45–2:00 | Resolve the alert, open **Alerts**, inspect the timeline and select PDF or JSON. | History shows acknowledgement times, highest escalation level, notes and resolution. |

## Other scenarios

- **Registration** uses a valid fictional national number format and a fixed code of **123456**. For India use ten digits beginning with 6–9. No message is sent. Consent and a local profile complete setup. The demo number opens the saved profile after verification. The simulated code expires after two minutes. Resend becomes available after 30 seconds.
- **Demo** includes a role switch, simulated acknowledgement, battery drop/recharge, movement, fall, timer acceleration and offline mode. For offline delivery enable offline mode, start a simulated alert, then disable offline mode. Pending alerts start their escalation clock on delivery. A resolved queued alert never sends.
- **Home** offers five simulated services, a fake incoming call, a volume-controlled Web Audio siren, a 15-second walk test, check-in, motion guard and a tracking link valid for 15 minutes. Triple-tap the power icon within two seconds for silent SOS.
- **Motion guard** can use DeviceMotion after opt-in where the browser permits. The fall button works without a sensor. A missed 15-second confirmation triggers a simulated alert. Real sensor detection is experimental.
- **Contacts** supports editing, priority, simulated invitations, acceptance and independent sharing rules. To see a restriction, turn off medical sharing for Mom and inspect her next incoming alert.
- **Profile** includes medical details, language preference, theme, PIN, alert timeout, volume, consent, simulated SMS history, privacy controls and logout. Deleting the local account restores the fictional example data. JSON preserves all note text. The PDF uses a built-in Latin font.

## Implementation and verification

- Next.js App Router, TypeScript, Tailwind CSS, Inter, Framer Motion and Lucide. The local shadcn-style UI primitives in `components/ui/core.tsx` use Radix Dialog/Switch and class-variance-authority.
- `lib/engine.ts` contains typed records, alert transitions and timestamp-based escalation rules. `lib/store.tsx` connects React Context, localStorage, BroadcastChannel and storage events. The SVG map is schematic. Time, distance, battery, call state and GPS are simulations.
- Run `npm test` for the engine tests, `npm run typecheck` for TypeScript, and `npm run build` followed by `npm start` to serve the production build.
- The simulation stores one shared profile per origin. Consent filters the display. Browser storage, PIN and OTP are not production security controls. Links operate in the same browser profile and origin only. Separate devices do not sync. Keep at least one tab running. Sleeping tabs can delay updates. Offline queuing requires the app to have loaded first. Browser audio policies require a gesture in the responder tab.
- This prototype intentionally uses simulated emergency types selected by the user. It provides no medical diagnosis or first-aid instructions.



## Test on a phone

Use a trusted HTTPS deployment of this folder on a compatible phone. The computer loopback address only works on the computer. Sign in with the demo number and code 123456, then choose Motion guard. Leave the guard off and tap Test phone sensor. Allow motion access and gently tilt the phone. Confirm the three numbers change and stop the test. No readings means detection has not been verified. Use Simulate fall separately to test the countdown. Keep the tab visible and the device unlocked. Never drop a device to test this feature.

## Circle map

Drag, pinch, zoom or tap a contact. Recenter restores the simulated position. Satellite imagery comes from [Esri World Imagery](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer). The browser sends the tile coordinates and normal network metadata to Esri. All positions, routes and facility labels are fictional. The illustrated map works without external tiles. Do not use it for navigation.

