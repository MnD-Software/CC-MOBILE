# Cake City 2.5.0

## New in the 2.5 update

- Open **What's new** beside the personalised row on Home. Each entry opens its feature. Near-term events take priority over cake picks.
- In **Celebration Hub**, saved dates repeat annually. Use Find cake to plan for that day, Order again to review past favourites, or Schedule gift to start a card for 9 am Kenya time. After 9 am on the day itself, use Send gift. Check the recipient and time before confirming. Reminders appear in the app.
- In **Bring my cake to life**, try Daylight, Golden and Soft. Expand the view and rotate or cut the cake. Share an editable copy from the portrait. After importing a copy, the portrait lists changes during the editing session. Share my version sends a separate copy.
- In **Club → Challenges**, choose Tier, Reward or Planner. In the coupon wallet, Just for you filters personal offers when both personal and general offers are available. Existing earning and redemption rules still apply.
- In **Track order**, tap a stage to inspect its recorded time. Rider distance is a straight-line estimate for a recent, accurate position and a matching pin. The iOS Live Activity uses the available delivery estimate and shows stage progress.
- During hosted test checkout, use Custom amount for KSh 1–100,000 in whole shillings. Check delivery using another registered customer account or My wallet. These gifts only work during no-charge checkout.

## Customer walkthrough

- In Shop, open Need it by, choose an available time and guest count, and apply saved flavours and budget. Eggless uses explicit recipe options. Select the correct recipe again on the product and check allergens with the bakery. Size pricing is advisory until checkout.
- In DIY → Saved, use Share editable copy. The invitation includes the cake message and topper. Paste the entire message into Open a shared design, then open a copy. The recipient starts a separate sketch. The app checks current inventory before opening it. Share the edited copy back to continue collaborating. This is asynchronous and anyone with the code can read it.
- In Club → Gift cards, supported accounts can schedule delivery in Kenya time up to 366 days ahead. The default scheduled time is the next midnight. The Sent tab shows scheduling and wallet delivery, with no read receipt. Release requires the scheduled time and successful payment verification. An open wallet refreshes periodically. No background push is promised at midnight.
- In Club → Challenges, view badges earned through qualifying purchases and saved dates. Badges have no cash value.
- In My usual, personalised accounts can see repeat favourites across up to 30 qualifying orders. Turn personalisation off under My flavours & budget to hide insights.
- At checkout, open Send a cake as a gift and choose a saved contact. This copies only the name and phone. Check the destination separately before confirming.

## Release and verification

Run the existing additive backend migration before serving the updated API. It adds gift_schedules without rewriting purchases. Check /ready/db, /v1/experience/size-prices and the deliver_at field on the gift purchase contract. No payment, provider, or test-checkout flags change. Hosted test checkout does not grant spendable gifts. Check the server capability before testing scheduled delivery on shared accounts.

The compatibility release targets existing iOS TestFlight runtime 0.3.5. The replacement TestFlight and Android preview installers use runtime 2.5.0. Keep the channels separate. Check the runtime on each published update before distribution.

On physical devices, verify a cold start, an update on relaunch, a pasted design with Unicode lettering, a time across midnight, a saved contact, and a large-font checkout. Verify external group assignment in App Store Connect after processing. Store approval, live payment, and performance targets require separate evidence.
