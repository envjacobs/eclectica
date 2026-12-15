'use strict';
// 18. INITIALIZATION & FIREBASE AUTH STATE LISTENER
    // =========================================================================
    function bindCloudRecoveryEvents() {
      const backupButton = document.getElementById('backupCloudProfileBtn');
      const restoreButton = document.getElementById('restoreLocalCloudBtn');

      backupButton.addEventListener('click', async () => {
        const user = state.currentUser;
        const recovery = state.cloudRecovery;
        if (!user || recovery.uid !== user.uid || !recovery.backupAvailable) return;
        backupButton.disabled = true;
        try {
          await downloadCloudProfileBackup(user.uid);
          recovery.backupDownloaded = true;
          restoreButton.classList.remove('hidden');
          showToast('Cloud profile backup download started. Review it before restoring local data.', 'success');
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          console.error('Cloud profile backup download failed:', error);
          showToast(`Could not download the cloud profile backup: ${detail}`, 'error');
        } finally {
          backupButton.disabled = false;
        }
      });

      restoreButton.addEventListener('click', async () => {
        const recovery = state.cloudRecovery;
        if (!state.currentUser || recovery.uid !== state.currentUser.uid || !recovery.backupDownloaded) return;
        restoreButton.disabled = true;
        try {
          const confirmed = await showCustomDialog({
            title: 'Replace Cloud Profile?',
            message: 'A backup download was started; make sure it is saved before continuing. This replaces the cloud profile with data currently saved in this browser. Continue only if this browser has the data you want to keep.',
            showInput: false,
            confirmText: 'Restore from This Browser'
          });
          if (!confirmed) return;
          if (await restoreLocalStateToCloud()) {
            state.cloudRecovery = { uid: null, backupAvailable: false, backupDownloaded: false };
            setCloudRecoveryControlsVisible(false);
            showToast('Cloud profile restored from this browser.', 'success');
          }
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          console.error('Local cloud profile restore failed:', error);
          showToast(`Cloud profile restore failed: ${detail}`, 'error');
        } finally {
          restoreButton.disabled = false;
        }
      });
    }

    window.bindCloudRecoveryEvents = bindCloudRecoveryEvents;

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
