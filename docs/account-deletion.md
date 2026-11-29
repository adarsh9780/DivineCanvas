# Account deletion

Settings → Profile → Account contains the two-step account deletion flow. The app calls the `delete-account` Appwrite Function from the signed-in session. The function resolves the caller with Appwrite's account endpoint before deleting that user through the Users API. It accepts no account ID from the client.

## Appwrite deployment

Create a Function with ID `delete-account`, Go 1.23 runtime, entry point `main.go`, execute access for authenticated users only, and dynamic API-key scope `users.write`. Set the function variable `READING_SYNC_DATABASE_ID` to the database containing the `reading_progress` table. The function deletes the caller’s synced device rows with their JWT before deleting the account. Deploy the contents of `backend/delete-account` and activate the deployment. The function reads the Appwrite endpoint and project from the runtime environment.

Verify the flow with a disposable account. Confirm deletion removes that account and its sessions, guests cannot invoke the function, and local books, notes, and progress remain readable. Update the function to delete associated cloud reading data when cloud sync is introduced.
