fetch('global.html?v=1')
  .then(response => response.text())
  .then(data => {
    const temp = document.createElement('div');
    temp.innerHTML = data;

    const header = temp.querySelector('#site-header');
    const footer = temp.querySelector('#site-footer');

    const headerTarget = document.getElementById('global-header');
    const footerTarget = document.getElementById('global-footer');

    if (header && headerTarget) {
      headerTarget.innerHTML = header.innerHTML;
    }

    if (footer && footerTarget) {
      footerTarget.innerHTML = footer.innerHTML;
    }
  })
  .catch(error => {
    console.error('Error loading global header/footer:', error);
  });

function toggleWatchNav() {
  const nav = document.getElementById('mainNav');
  if (nav) {
    nav.classList.toggle('show-watch-nav');
  }
}

/* 🔥 UPDATED SHARE FUNCTION (mobile + desktop friendly) */
function shareCurrentPage() {
  const path = window.location.pathname;
  const fullUrl = 'https://curiositydrop.com' + path;

  if (navigator.share) {
    navigator.share({
      title: document.title,
      url: fullUrl
    }).catch(() => {});
    return;
  }

  window.open(
    'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(fullUrl),
    '_blank',
    'width=600,height=500'
  );
}

/*
 * FEATURED POPUP TEMPORARILY DISABLED.
 * Keep the popup HTML/CSS in index.html for future reuse.
 * Remove or comment out this block when the next featured promotion is ready.
 */
document.addEventListener('DOMContentLoaded', function () {
  const featuredPopup = document.getElementById('featured-popup');

  if (!featuredPopup) {
    return;
  }

  function keepFeaturedPopupHidden() {
    featuredPopup.classList.add('is-hidden');
    featuredPopup.style.setProperty('display', 'none', 'important');
  }

  keepFeaturedPopupHidden();

  const observer = new MutationObserver(keepFeaturedPopupHidden);
  observer.observe(featuredPopup, {
    attributes: true,
    attributeFilter: ['class', 'style']
  });
});

/*
 * Musician directory filter compatibility fix.
 * Older profile cards use mixed separators and labels such as:
 * "drums/percussion", "multi-instrumentalist", "keyboards", and "voice".
 * This normalizes both dropdown selections and card data before matching.
 */
document.addEventListener('DOMContentLoaded', function () {
  const genreFilter = document.getElementById('genreFilter');
  const instrumentFilter = document.getElementById('instrumentFilter');
  const musicianCards = document.querySelectorAll('.musician-directory .profile-card');

  if (!genreFilter || !instrumentFilter || !musicianCards.length) {
    return;
  }

  function normalizeToken(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]/g, '');
  }

  function expandInstrumentAliases(tokens) {
    const expanded = new Set(tokens);

    tokens.forEach(token => {
      if (token === 'drumspercussion') {
        expanded.add('drums');
        expanded.add('percussion');
      }

      if (token === 'multiinstrumentalist') {
        expanded.add('multiinstrumentalist');
      }

      if (['keys', 'keyboard', 'keyboards', 'piano', 'organ'].includes(token)) {
        expanded.add('keys');
      }

      if (token === 'voice') {
        expanded.add('vocals');
      }

      if (token === 'rhythmguitar') {
        expanded.add('guitar');
      }
    });

    return expanded;
  }

  function getTokens(value) {
    const raw = String(value || '')
      .split(/[,/|]+/)
      .map(normalizeToken)
      .filter(Boolean);

    return new Set(raw);
  }

  function applyDirectoryFilters() {
    const selectedGenre = normalizeToken(genreFilter.value);
    const selectedInstrument = normalizeToken(instrumentFilter.value);

    musicianCards.forEach(card => {
      const genreTokens = getTokens(card.dataset.genre);
      const instrumentTokens = expandInstrumentAliases(getTokens(card.dataset.instrument));

      const genreMatch = selectedGenre === 'all' || genreTokens.has(selectedGenre);
      const instrumentMatch = selectedInstrument === 'all' || instrumentTokens.has(selectedInstrument);

      card.style.display = genreMatch && instrumentMatch ? '' : 'none';
    });
  }

  genreFilter.addEventListener('change', applyDirectoryFilters);
  instrumentFilter.addEventListener('change', applyDirectoryFilters);
});
