/* Spring App Store - configuration
 * Leave supabaseUrl / supabaseAnonKey empty to run in DEMO MODE (accounts and submissions are stored in
 * the browser only). Fill them in to enable the real Spring ID (see README.md). */
window.SPRING_CONFIG = {
  supabaseUrl: "https://rghdwqbyydsebzlyuzbr.supabase.co/rest/v1/",        // e.g. "https://abcdxyz.supabase.co"
  supabaseAnonKey: "sb_publishable_q7ztQ0khjW34wJn0KzmO8w_WlxbCI83",    // the public "anon" key (safe to publish)
  launcherUrl: "https://getspring.dev/",        // optional: where people can download Spring Launcher
  github: { owner: "SpringAppStorr", repo: "SpringAppStore.github.io", workflow: "deploy.yml", ref: "main" }  // optional: "Deploy now" button for reviewers
};
