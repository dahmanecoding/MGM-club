# MGM Faenza

MGM is the Faenza miniature gaming club founded in 1983, focused on Age of Sigmar with occasional tournament participation. Its two venues are Cappuccini and Franchi. Exact meeting details are confirmed by the club; no street addresses or fixed schedule have been supplied.

The Italian website helps beginners choose a play style and contact the club. Signed-in members manage their profiles and armies, propose game days and join games. New members require existing club approval. Staff capabilities and database RLS govern the admin console.

The requested extension is an installable mobile web app. Installed mode opens an interactive fantasy atlas, not the marketing homepage. Five bottom destinations are Mappa, Giornate, Crea giornata, Armate and Profilo. The central create action is larger and accented. Venue popups display real upcoming game days from Supabase, with honest empty, loading and error states. The existing illustrated Faenza atlas and incumbent dark green/antique brass identity are retained.

Installation uses platform capabilities: Android installation prompt where available, Safari instructions on iOS. Read-only static shell and atlas work offline after caching; database reads and writes need a connection. Preserve existing website, authentication, staff access and member functions. No new database schema is needed.
