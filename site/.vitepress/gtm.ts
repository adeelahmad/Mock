// Google Tag Manager, for the GitHub Pages build only. pages.yml sets GTM_ID; local builds,
// forks and the self-hosted Go binary leave it unset, so they load no tag at all.
export const gtmId = (process.env.GTM_ID ?? '').trim();

// The standard GTM loader plus a gtag() shim on the same dataLayer.
export const gtmScript = (id: string) =>
  `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());` +
  `(function(w,d,s,l,i){w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],` +
  `j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})` +
  `(window,document,'script','dataLayer',${JSON.stringify(id)});`;
