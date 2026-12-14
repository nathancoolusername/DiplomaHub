import "./app-intro.css";

// The installed app's opening animation (CSS only: app-intro.css). It's in the
// server HTML so it covers the page from the very first paint; the website in
// a browser tab never shows it, nor do computers. The script hides it again
// for the rest of the launch (a reload or a link that loads a new page
// doesn't replay it) and marks Android, which starts from its own icon circle.
const ONCE = `try{var e=document.getElementById("app-intro");if(sessionStorage.getItem("dh-intro"))e.setAttribute("data-seen","");else{sessionStorage.setItem("dh-intro","1");if(/Android/.test(navigator.userAgent))e.setAttribute("data-android","")}}catch(_){}`;

export function AppIntro() {
  return (
    <>
      <div id="app-intro" className="app-intro" aria-hidden="true" suppressHydrationWarning>
        <div className="app-intro__mark">
          <span>DH</span>
          <span className="app-intro__dot" />
        </div>
        <span className="app-intro__word">DiplomaHub</span>
      </div>
      <script dangerouslySetInnerHTML={{ __html: ONCE }} />
    </>
  );
}
