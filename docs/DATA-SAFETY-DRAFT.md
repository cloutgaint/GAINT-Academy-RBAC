# Google Play data safety working declaration

**Management, privacy counsel and engineering must reconcile this draft with the deployed configuration and Play definitions before submission.**

Potentially collected categories: personal information (name, email, phone/user ID), app activity, messages, files/documents, financial transaction references, approximate/precise location, photos/camera data, device/push identifiers, diagnostics and security/audit activity. HR or health data may be present only where the institution enables those workflows.

Purposes may include app functionality, account management, education/administration, fraud prevention/security, communications, analytics strictly required for operations, and legal compliance. Data is not declared as sold. Sharing may occur with the institution and contracted hosting, notification, email/SMS and payment providers; exact declarations depend on contracts and SDK/provider behavior.

In transit encryption is required. Native session and offline cache are encrypted. Users can request deletion through the institution’s approved process; account deletion must address dependent statutory/academic/finance records rather than promise unconditional erasure. Retention, optionality, ephemerality, child-directed status and every SDK’s collection must be validated in the final Play form.

Permissions requiring prominent review: Camera, precise/approximate location and notifications. The app does not request background location in the current release. Test that denied permissions preserve core access and describe each permission in store review notes.
