# Translation reports

The book menu offers **Report a translation issue** when a passage is loaded and the app has an Appwrite endpoint and project ID. The app saves reports in its existing local SQLite database before attempting delivery. It retries while the app is active and reuses the same row ID if a submission is interrupted. The edition field is the SHA-256 of the downloadable book in the app catalog.

## Appwrite Cloud setup

1. Create a project and register the DivineCanvas iOS, Android and any web platforms you intend to support.
2. Create a TablesDB database with ID `divinecanvas` and a table with ID `translation_reports`. Create these required columns.

   | Column | Type |
   | --- | --- |
   | `bookId` | String, 64 characters |
   | `passageId` | String, 160 characters |
   | `language` | Enum, `en`, `hi`, `sa` |
   | `edition` | String, 64 characters |
   | `message` | String, 1,000 characters |

3. Disable row security. Grant **Create** to **Any** and leave public read, update, and delete permissions empty. Review submissions from the project console. The mobile app uses Appwrite's client endpoint and its rate limits for this first milestone.
4. Set `EXPO_PUBLIC_APPWRITE_ENDPOINT` to the project API endpoint including `/v1`, and `EXPO_PUBLIC_APPWRITE_PROJECT_ID` to the project ID. These are public configuration values. No server API key is needed in the app.
5. Send a test report as a guest, verify it appears once in the console, and verify a guest cannot list, read, update, or delete it. Repeat after submitting offline, killing the app, and reopening with a connection.
