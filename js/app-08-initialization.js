'use strict';
// 18. INITIALIZATION & FIREBASE AUTH STATE LISTENER
    // =========================================================================
    const initializeEclectica = async () => {
      loadAllStateFromStorage();
      applyTheme();
      renderGameFilterCheckboxes();
      bindEvents();
      syncAllViews();
      renderRoadmapPage();
      renderHomepagePerimeterLogos();
      drawLiveRandomCollage();

      const loadedShared = await checkAndLoadSharedDeckFromUrl();
      if (!loadedShared) {
        switchTopPage('home');
      }

      onAuthStateChanged(auth, async (user) => {
        if (user) {
          await handleUserSignedIn(user);
        } else {
          handleUserSignedOut();
        }
      });
    };

    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', initializeEclectica, { once: true });
    } else {
      initializeEclectica();
    }

Object.assign(window, {
  initializeEclectica,
});
