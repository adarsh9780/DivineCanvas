# Translation reports

The book menu offers **Report a translation issue** when a passage is loaded and the app has the Appwrite endpoint, project ID, database ID and table ID. The app saves reports in its existing local SQLite database before attempting delivery. It retries while the app is active and reuses the same row ID if a submission is interrupted. The edition field is the SHA-256 of the downloadable book in the app catalog.

## Appwrite Cloud setup

1. Create a project and register the DivineCanvas iOS, Android and any web platforms you intend to support.
2. Create a TablesDB database named `divinecanvas` and a table named `translation_reports`. Create these required columns.

   | Column | Type |
   | --- | --- |
   | `bookId` | Text, 64 characters |
   | `passageId` | Text, 160 characters |
   | `language` | Enum, `en`, `hi`, `sa` |
   | `edition` | Text, 64 characters |
   | `message` | Text, 1,000 characters |

3. Disable row security. Grant **Create** to **Any** and leave public read, update, and delete permissions empty. Review submissions from the project console. The mobile app uses Appwrite's client endpoint and its rate limits for this first milestone.
4. Set `EXPO_PUBLIC_APPWRITE_ENDPOINT` to the project API endpoint including `/v1`, and `EXPO_PUBLIC_APPWRITE_PROJECT_ID` to the project ID. Set `EXPO_PUBLIC_APPWRITE_DATABASE_ID` and `EXPO_PUBLIC_APPWRITE_REPORTS_TABLE_ID` to the actual IDs shown in the Console. These are public configuration values. No server API key is needed in the app.
5. Send a test report as a guest, verify it appears once in the console, and verify a guest cannot list, read, update, or delete it. Repeat after submitting offline, killing the app, and reopening with a connection.

## Private function rollout

Deploy `backend/translation-reports` to a staging Appwrite project before changing the current client table permissions. Configure `REPORT_DATABASE_ID`, `REPORT_TABLE_ID`, `REPORT_LIMIT_TABLE_ID`, and a randomly generated secret `REPORT_LIMIT_SECRET` of at least 32 characters. Use a private report table with the schema above and a separate private quota table with a required integer `count` column. The function needs the Appwrite runtime API key with row read and write scopes. Configure its HTTPS domain for guest requests and schedule it hourly.

Verify that Appwrite replaces caller-supplied client-IP and execution-trigger headers before enabling the endpoint. Check the 10-per-IP and 300-per-project hourly caps concurrently, that identical reports are accepted once, and that the expiry query removes only expired reports and counters. Confirm the project's bulk deletion support and schedule capacity in staging. Set `EXPO_PUBLIC_REPORT_FUNCTION_URL` on the staging client and verify delivery of an existing offline queue. Remove public Create from the legacy table only after clients are ready for cutover.
