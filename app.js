(function () {
  var dataEl = document.getElementById('store-data');
  var STORE = JSON.parse(dataEl.textContent || '{}');
  var BASE = document.body.getAttribute('data-base') || '';
  var ROUTE = document.body.getAttribute('data-route') || 'home';
  var CART_KEY = 'orar_cart_v1';
  var ORDERS_KEY = 'orar_orders_v1';
  var activeCategory = 'Tümü';
  var searchQuery = '';
  var lastLiveSig = '';
  var THEME_MAP = {
    ocean: { navyDeep: '#071326', navyMid: '#0c2240', navyTeal: '#0a3a4a', primary: '#1a64ec', primaryDeep: '#1d4ed8', secondary: '#00b4e6', soft: '#e0f2fe', bg: '#f3f6fb' },
    emerald: { navyDeep: '#05211a', navyMid: '#0b3529', navyTeal: '#0e4b3a', primary: '#059669', primaryDeep: '#047857', secondary: '#10b981', soft: '#d1fae5', bg: '#f2f9f6' },
    purple: { navyDeep: '#170f33', navyMid: '#281954', navyTeal: '#3a1e6e', primary: '#6d28d9', primaryDeep: '#5b21b6', secondary: '#8b5cf6', soft: '#ede9fe', bg: '#f6f4fc' },
    sunset: { navyDeep: '#26120b', navyMid: '#3f1d10', navyTeal: '#5c2812', primary: '#ea580c', primaryDeep: '#c2410c', secondary: '#f59e0b', soft: '#ffedd5', bg: '#fdf6f0' },
    ruby: { navyDeep: '#240c14', navyMid: '#3d1322', navyTeal: '#581b2f', primary: '#e11d48', primaryDeep: '#be123c', secondary: '#fb7185', soft: '#ffe4e6', bg: '#fcf4f6' }
  };
  var STATIC_SLUGS = {};
  (STORE.staticSlugs || []).forEach(function (s) { STATIC_SLUGS[String(s)] = true; });
  var QUERY_PAGE_SLUG = '';
  try {
    var qs = new URLSearchParams(window.location.search || '');
    var sp = (qs.get('sayfa') || '').trim().toLowerCase();
    if (sp) { QUERY_PAGE_SLUG = sp; ROUTE = 'page:' + sp; }
  } catch (e) {}

  function isSafeImgSrc(src) {
    if (!src) return false;
    var s = String(src).trim();
    if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) return true;
    if (/^https?:\/\//i.test(s)) return true;
    if (/^[a-zA-Z0-9._\-\/]+$/.test(s) && s.indexOf('..') === -1) return true;
    return false;
  }
  function url(path) {
    if (!path) return (BASE || './');
    var s = String(path).trim();
    if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(s) || /^https?:\/\//i.test(s) || s.indexOf('?') === 0) return s;
    return BASE + s;
  }
  function pageHref(slug) {
    if (!slug) return url('');
    return STATIC_SLUGS[slug] ? url(slug + '/') : url('?sayfa=' + encodeURIComponent(slug));
  }
  function applyTheme(themeId) {
    var p = THEME_MAP[themeId] || THEME_MAP.ocean;
    var root = document.documentElement;
    root.style.setProperty('--navy-deep', p.navyDeep);
    root.style.setProperty('--navy-mid', p.navyMid);
    root.style.setProperty('--navy-teal', p.navyTeal);
    root.style.setProperty('--blue', p.primary);
    root.style.setProperty('--blue-deep', p.primaryDeep);
    root.style.setProperty('--cyan', p.secondary);
    root.style.setProperty('--sky-soft', p.soft);
    root.style.setProperty('--bg', p.bg);
  }
  function updateChromeFromStore() {
    applyTheme(STORE.themeId);
    document.querySelectorAll('.brand-name').forEach(function (n) { n.textContent = STORE.brandName || 'Mağaza'; });
    var drawerTitle = document.querySelector('.drawer-head strong');
    if (drawerTitle) drawerTitle.textContent = STORE.brandName || 'Mağaza';
    if (isSafeImgSrc(STORE.logo)) {
      var logoResolved = url(STORE.logo);
      document.querySelectorAll('.brand-logo').forEach(function (img) {
        img.src = logoResolved;
        img.alt = STORE.brandName || '';
      });
      document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(function (lnk) {
        lnk.href = logoResolved;
      });
    }
    var waFab = document.querySelector('.wa-fab');
    if (waFab) {
      var cleanWa = String(STORE.whatsappNumber || '').replace(/\D/g, '');
      if (cleanWa) {
        waFab.href = 'https://wa.me/' + cleanWa + '?text=' + encodeURIComponent('Merhaba, ' + (STORE.brandName || '') + ' hakkında bilgi almak istiyorum.');
        waFab.target = '_blank';
        waFab.rel = 'noopener noreferrer';
      } else {
        waFab.href = url('iletisim/');
        waFab.removeAttribute('target');
        waFab.removeAttribute('rel');
      }
    }
    if (ROUTE === 'home' && STORE.brandName) {
      document.title = STORE.brandName;
    }
  }
  function parseFsVal(v) {
    if (!v || typeof v !== 'object') return null;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('timestampValue' in v) return v.timestampValue;
    return null;
  }
  function parseDocFields(doc) {
    var out = {};
    var f = (doc && doc.fields) || {};
    Object.keys(f).forEach(function (k) { out[k] = parseFsVal(f[k]); });
    return out;
  }
  function resolveLiveProductImg(key, data, localId) {
    if (data && isSafeImgSrc(data)) return data;
    var resMap = STORE.resMap || {};
    if (key && resMap[key]) return resMap[key];
    if (key && /^https?:\/\//i.test(key)) return key;
    if (key && key.indexOf('images/') === 0 && isSafeImgSrc(key)) return key;
    return STORE.banner || STORE.logo || '';
  }
  function isUserTyping() {
    var ae = document.activeElement;
    if (!ae) return false;
    var tag = (ae.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }
  var jsonFallbackDone = false;
  function fetchJsonNoCache(u, label) {
    return fetch(u, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) {
        if (window.console && console.warn) {
          console.warn('[Orar TR]', label, 'HTTP', r.status, u);
        }
        return { ok: false, status: r.status, data: null };
      }
      return r.json().then(function (d) { return { ok: true, status: r.status, data: d }; });
    }).catch(function (err) {
      if (window.console && console.warn) {
        console.warn('[Orar TR]', label, 'bağlantı hatası', err);
      }
      return { ok: false, status: 0, data: null };
    });
  }
  function applyStoreJsonSnapshot(snap) {
    if (!snap || typeof snap !== 'object') return;
    Object.keys(snap).forEach(function (k) {
      if (snap[k] !== undefined && snap[k] !== null) STORE[k] = snap[k];
    });
    updateChromeFromStore();
    buildDrawer();
    renderFooter();
    if (!((ROUTE === 'checkout' || ROUTE === 'contact' || ROUTE === 'query' || ROUTE === 'products') && isUserTyping())) {
      renderMain();
    }
  }
  function tryStaticJsonFallback() {
    if (jsonFallbackDone) return;
    jsonFallbackDone = true;
    fetchJsonNoCache(url('data/store.json?t=' + Date.now()), 'store.json').then(function (res) {
      if (res.ok && res.data) applyStoreJsonSnapshot(res.data);
    });
  }
  function syncLiveFromCloud() {
    if (!hasCloudConfig()) {
      tryStaticJsonFallback();
      return;
    }
    var pid = encodeURIComponent(String(STORE.firebaseProjectId).trim());
    var dbId = encodeURIComponent(String(STORE.firestoreDatabaseId).trim());
    var uid = encodeURIComponent(String(STORE.storeOwnerUid).trim());
    var base = 'https://firestore.googleapis.com/v1/projects/' + pid + '/databases/' + dbId + '/documents/users/' + uid;
    Promise.all([
      fetchJsonNoCache(base + '/storefront/config', 'storefront/config'),
      fetchJsonNoCache(base + '/products?pageSize=200', 'products'),
      fetchJsonNoCache(base + '/pages?pageSize=100', 'pages')
    ]).then(function (res) {
      var cfgRes = res[0];
      var prodRes = res[1];
      var pageRes = res[2];
      var cfgDoc = cfgRes.ok ? cfgRes.data : null;
      var anyOk = cfgRes.ok || prodRes.ok || pageRes.ok;
      if (!anyOk) {
        tryStaticJsonFallback();
        return;
      }
      var sigParts = [];

      if (cfgDoc && cfgDoc.fields) {
        var c = parseDocFields(cfgDoc);
        sigParts.push(cfgDoc.updateTime || JSON.stringify(c));
        ['brandName', 'themeId'].forEach(function (k) {
          if (typeof c[k] === 'string' && c[k].trim() !== '') STORE[k] = c[k];
        });
        [
          'heroBadge','heroTitle','heroSubtitle','heroButtonText','heroSecondaryButtonText',
          'trustBadge1','trustBadge2','trustBadge3',
          'feature1Title','feature1Desc','feature2Title','feature2Desc','feature3Title','feature3Desc',
          'contactCtaTitle','contactCtaSubtitle','contactCtaButtonText',
          'checkoutBannerTitle','checkoutBannerSubtitle','checkoutInfoNotice','iyzicoNoticeText',
          'orderQueryTitle','orderQuerySubtitle',
          'contactBannerTitle','contactBannerSubtitle','contactFormTitle','contactFormSubtitle',
          'footerLinksTitle','footerLegalTitle','pageCtaTitle','pageCtaSubtitle',
          'aboutBadge','aboutTitle','aboutContent','productsSectionTitle','productsSectionSubtitle',
          'address','phone','email','whatsappNumber','bankInfo','copyrightText','poweredByText'
        ].forEach(function (k) {
          if (typeof c[k] === 'string') STORE[k] = c[k];
        });
        if (typeof c.iyzicoEnabled === 'boolean') STORE.iyzicoEnabled = c.iyzicoEnabled;
        if (typeof c.iyzicoProxyUrl === 'string') STORE.iyzicoProxyUrl = c.iyzicoProxyUrl.trim();
        if (typeof c.kvkkText === 'string') STORE.legal.kvkk = c.kvkkText;
        if (typeof c.privacyPolicyText === 'string') STORE.legal.privacy = c.privacyPolicyText;
        if (typeof c.termsText === 'string') STORE.legal.terms = c.termsText;
        if (typeof c.logoData === 'string') {
          if (c.logoData !== '' && isSafeImgSrc(c.logoData)) STORE.logo = c.logoData;
          else if (c.logoData === '' && STORE.initialLogo) STORE.logo = STORE.initialLogo;
        }
        if (typeof c.bannerData === 'string') {
          if (c.bannerData !== '' && isSafeImgSrc(c.bannerData)) STORE.banner = c.bannerData;
          else if (c.bannerData === '' && STORE.initialBanner) STORE.banner = STORE.initialBanner;
        }
        if (typeof c.whatsappNumber === 'string') {
          STORE.whatsappNumber = c.whatsappNumber.replace(/\D/g, '');
        }
      }

      if (prodRes.ok && prodRes.data) {
        var rawProds = Array.isArray(prodRes.data.documents) ? prodRes.data.documents : [];
        var mappedProds = rawProds.map(function (d) {
          var p = parseDocFields(d);
          var lid = Number(p.localId) || 0;
          return {
            id: lid || d.name.split('/').pop(),
            name: p.name || 'Ürün',
            description: p.description || '',
            paymentNote: p.paymentNote || '',
            price: Number(p.price) || 0,
            category: p.category || 'Genel',
            active: p.active !== false,
            image: resolveLiveProductImg(p.imageKey, p.imageData, lid),
            _ut: d.updateTime || ''
          };
        }).filter(function (x) { return x.active; }).sort(function (a, b) {
          return (Number(a.id) || 0) - (Number(b.id) || 0);
        });
        STORE.products = mappedProds;
        sigParts.push('P:' + mappedProds.map(function (x) {
          var im = String(x.image || '');
          return x.id + ':' + x._ut + ':' + x.price + ':' + x.name + ':' + x.description.length + ':' + x.category + ':' + im.length + ':' + im.slice(-12);
        }).join('|'));
      }

      if (pageRes.ok && pageRes.data) {
        var rawPages = Array.isArray(pageRes.data.documents) ? pageRes.data.documents : [];
        var mappedPages = rawPages.map(function (d) {
          var pg = parseDocFields(d);
          return {
            id: Number(pg.localId) || 0,
            title: pg.title || 'Sayfa',
            subtitle: pg.subtitle || '',
            slug: pg.slug || '',
            content: pg.content || '',
            published: pg.published !== false,
            _ut: d.updateTime || ''
          };
        }).filter(function (x) { return x.published && x.slug; }).sort(function (a, b) {
          return (a.id || 0) - (b.id || 0);
        });
        STORE.pages = mappedPages;
        sigParts.push('G:' + mappedPages.map(function (x) {
          return x.id + ':' + x._ut + ':' + x.slug + ':' + x.title + ':' + x.content.length;
        }).join('|'));
      }

      var newSig = sigParts.join('##');
      if (newSig && newSig !== lastLiveSig) {
        lastLiveSig = newSig;
        updateChromeFromStore();
        buildDrawer();
        renderFooter();
        if (!((ROUTE === 'checkout' || ROUTE === 'contact' || ROUTE === 'query' || ROUTE === 'products') && isUserTyping())) {
          renderMain();
        }
      }
    });
  }
  function formatTL(val) {
    var num = Number(val) || 0;
    return num.toLocaleString('tr-TR', { maximumFractionDigits: num % 1 === 0 ? 0 : 2 }) + ' TL';
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }
  function link(href, cls, text) {
    var a = document.createElement('a');
    a.href = href;
    if (cls) a.className = cls;
    if (text !== undefined && text !== null) a.textContent = String(text);
    return a;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    setTimeout(function () { t.classList.remove('show'); }, 2700);
  }
  function hasCloudConfig() {
    return Boolean(STORE.firebaseProjectId && STORE.firestoreDatabaseId && STORE.storeOwnerUid);
  }
  function genDocId(prefix) {
    var rnd = Math.random().toString(36).slice(2, 10);
    return prefix + '_' + Date.now() + '_' + rnd;
  }
  function saveToCloud(collection, docId, fields) {
    if (!hasCloudConfig()) {
      return Promise.reject(new Error('Orar TR kayıt bağlantısı yapılandırılmamış. Lütfen uygulamadan Yayınla tuşuna basarak siteyi güncelleyin.'));
    }
    var pid = String(STORE.firebaseProjectId).trim();
    var dbId = String(STORE.firestoreDatabaseId).trim();
    var uid = String(STORE.storeOwnerUid).trim();
    var endpoint = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(pid) +
      '/databases/' + encodeURIComponent(dbId) + '/documents:commit';
    var docName = 'projects/' + pid + '/databases/' + dbId + '/documents/users/' + uid + '/' + collection + '/' + docId;
    var body = {
      writes: [{
        update: { name: docName, fields: fields },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
        ],
        currentDocument: { exists: false }
      }]
    };
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (resp) {
      if (!resp.ok) {
        return resp.text().then(function (t) {
          throw new Error('Kayıt sunucusu yanıt vermedi (HTTP ' + resp.status + ').');
        });
      }
      return resp.json();
    });
  }
  function statusBadgeClass(st) {
    if (st === 'Onaylandı') return 'status-badge status-approved';
    if (st === 'Hazırlanıyor') return 'status-badge status-processing';
    if (st === 'Tamamlandı') return 'status-badge status-completed';
    if (st === 'İptal') return 'status-badge status-cancelled';
    return 'status-badge status-pending';
  }
  function sha256Hex(text) {
    var clean = String(text || '').trim().toLowerCase();
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(clean)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) {
          return ('00' + b.toString(16)).slice(-2);
        }).join('');
      });
    }
    return Promise.reject(new Error('Tarayıcı SHA-256 özetlemeyi desteklemiyor.'));
  }
  function saveOrderAndStatusToCloud(orderDocId, orderFields, orderNumber, statusFields) {
    if (!hasCloudConfig()) {
      return Promise.reject(new Error('Orar TR kayıt bağlantısı yapılandırılmamış. Lütfen uygulamadan Yayınla tuşuna basarak siteyi güncelleyin.'));
    }
    var pid = String(STORE.firebaseProjectId).trim();
    var dbId = String(STORE.firestoreDatabaseId).trim();
    var uid = String(STORE.storeOwnerUid).trim();
    var endpoint = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(pid) +
      '/databases/' + encodeURIComponent(dbId) + '/documents:commit';
    var orderName = 'projects/' + pid + '/databases/' + dbId + '/documents/users/' + uid + '/orders/' + orderDocId;
    var statusName = 'projects/' + pid + '/databases/' + dbId + '/documents/users/' + uid + '/orderStatus/' + orderNumber;
    var body = {
      writes: [
        {
          update: { name: orderName, fields: orderFields },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
          ],
          currentDocument: { exists: false }
        },
        {
          update: { name: statusName, fields: statusFields },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
          ],
          currentDocument: { exists: false }
        }
      ]
    };
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (resp) {
      if (!resp.ok) {
        return saveToCloud('orders', orderDocId, orderFields);
      }
      return resp.json();
    });
  }
  function strField(v, maxLen) {
    return { stringValue: String(v || '').trim().slice(0, maxLen) };
  }
  function copyText(txt, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(msg); }).catch(function () { toast('Kopyalanamadı'); });
    } else {
      var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); toast(msg); } catch (e) {}
      document.body.removeChild(ta);
    }
  }
  function getCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveCart(cart) { localStorage.setItem(CART_KEY, JSON.stringify(cart)); updateCartBadge(); }
  function getOrders() {
    try { return JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveOrders(orders) { localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); }
  function cartCount() {
    return getCart().reduce(function (s, i) { return s + (Number(i.qty) || 0); }, 0);
  }
  function updateCartBadge() {
    var c = String(cartCount());
    var b1 = document.getElementById('cartBadge');
    var b2 = document.getElementById('deskCartBadge');
    if (b1) b1.textContent = c;
    if (b2) b2.textContent = c;
  }
  function addToCart(productId) {
    var cart = getCart();
    var found = cart.find(function (i) { return String(i.id) === String(productId); });
    if (found) found.qty += 1; else cart.push({ id: productId, qty: 1 });
    saveCart(cart);
    var p = (STORE.products || []).find(function (x) { return String(x.id) === String(productId); });
    toast((p ? p.name : 'Ürün') + ' sepete eklendi');
  }
  function setQty(productId, qty) {
    var cart = getCart();
    if (qty <= 0) cart = cart.filter(function (i) { return String(i.id) !== String(productId); });
    else cart.forEach(function (i) { if (String(i.id) === String(productId)) i.qty = qty; });
    saveCart(cart); renderMain();
  }
  function cartLines() {
    return getCart().map(function (item) {
      var p = (STORE.products || []).find(function (x) { return String(x.id) === String(item.id); });
      return p ? { product: p, qty: item.qty, subtotal: p.price * item.qty } : null;
    }).filter(Boolean);
  }
  function genOrderNo() {
    return 'ORAR-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
  }
  function makeBanner(title, subtitle) {
    var b = el('section', 'banner-head');
    var inner = el('div', 'banner-head-inner');
    inner.appendChild(el('h1', '', title));
    if (subtitle) inner.appendChild(el('p', '', subtitle));
    b.appendChild(inner);
    return b;
  }
  function makeField(labelText, type, name, placeholder, required) {
    var f = el('div', 'field');
    f.appendChild(el('label', '', labelText + (required ? ' *' : '')));
    var inp = type === 'textarea' ? el('textarea') : el('input');
    if (type !== 'textarea') inp.type = type; else inp.rows = 3;
    inp.name = name; inp.placeholder = placeholder || '';
    if (required) inp.required = true;
    f.appendChild(inp);
    return { wrap: f, input: inp };
  }
  function makeProductCard(p) {
    var card = el('div', 'card product-card');
    var imgWrap = el('div', 'product-img-wrap');
    var img = el('img', 'product-img');
    img.src = url(p.image || STORE.banner); img.alt = p.name; img.loading = 'lazy';
    imgWrap.appendChild(img); card.appendChild(imgWrap);

    var top = el('div', 'product-top');
    top.appendChild(el('h3', '', p.name));
    if (p.category) top.appendChild(el('span', 'pill-badge', p.category));
    card.appendChild(top);
    card.appendChild(el('p', 'product-desc', p.description));

    var foot = el('div', 'product-foot');
    if (p.paymentNote) foot.appendChild(el('div', 'payment-note', p.paymentNote));
    foot.appendChild(el('div', 'price', formatTL(p.price)));
    var btn = el('button', 'btn-primary', '🛒 Sepete Ekle');
    btn.type = 'button';
    btn.onclick = function () { addToCart(p.id); };
    foot.appendChild(btn);
    card.appendChild(foot);
    return card;
  }

  function makeContactInfoCard() {
    var card = el('div', 'card');
    card.appendChild(el('span', 'pill-badge', '📍 İletişim Bilgileri'));
    var t = el('h3', '', 'Bize Doğrudan Ulaşın');
    t.style.margin = '12px 0 8px';
    card.appendChild(t);
    [
      ['📍', 'Adres', STORE.address],
      ['📞', 'Telefon', STORE.phone],
      ['✉️', 'E-posta', STORE.email],
    ].forEach(function (row) {
      if (!row[2]) return;
      var item = el('div', 'info-item');
      item.appendChild(el('div', 'info-item-ico', row[0]));
      var tx = el('div');
      tx.appendChild(el('small', '', row[1]));
      tx.appendChild(el('strong', '', row[2]));
      item.appendChild(tx);
      card.appendChild(item);
    });
    if (STORE.whatsappNumber) {
      var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent('Merhaba, ' + STORE.brandName + ' hakkında bilgi almak istiyorum.'), 'btn-wa', '💬 WhatsApp ile Hemen Yaz');
      wa.style.marginTop = '16px'; wa.target = '_blank'; wa.rel = 'noopener noreferrer';
      card.appendChild(wa);
    }
    return card;
  }

  function makeContactFormCard() {
    var card = el('div', 'card');
    var form = el('form');
    form.appendChild(el('h3', '', STORE.contactFormTitle || 'İletişim Formu'));
    var sub = el('p', '', STORE.contactFormSubtitle || 'Mesajınız doğrudan mağaza yönetim uygulamasına kaydedilir.');
    sub.style.color = 'var(--muted)'; sub.style.fontSize = '0.9rem'; sub.style.margin = '4px 0 16px';
    form.appendChild(sub);

    var errBox = el('div', 'info-note');
    errBox.style.display = 'none';
    errBox.style.background = 'var(--crimson-soft)';
    errBox.style.color = 'var(--crimson-dark)';
    form.appendChild(errBox);

    var g1 = el('div', 'field-grid two');
    var fName = makeField('Ad Soyad', 'text', 'name', 'Adınız soyadınız', true);
    var fEmail = makeField('E-posta', 'email', 'email', 'ornek@eposta.com', true);
    g1.appendChild(fName.wrap); g1.appendChild(fEmail.wrap);
    g1.style.marginBottom = '14px';

    var g2 = el('div', 'field-grid two');
    var fPhone = makeField('Telefon', 'tel', 'phone', '05XX XXX XX XX', false);
    var fSubj = makeField('Konu', 'text', 'subject', 'Bilgi / Teklif / Destek', false);
    g2.appendChild(fPhone.wrap); g2.appendChild(fSubj.wrap);
    g2.style.marginBottom = '14px';

    var fMsg = makeField('Mesajınız', 'textarea', 'message', 'Size nasıl yardımcı olabiliriz?', true);
    var submit = el('button', 'btn-primary', '📨 Mesajı Gönder');
    submit.type = 'submit';
    form.appendChild(g1); form.appendChild(g2); form.appendChild(fMsg.wrap); form.appendChild(submit);
    card.appendChild(form);

    form.onsubmit = function (ev) {
      ev.preventDefault();
      errBox.style.display = 'none';
      var name = fName.input.value.trim();
      var email = fEmail.input.value.trim();
      var phone = fPhone.input.value.trim();
      var subject = fSubj.input.value.trim() || 'Web İletişim Formu';
      var message = fMsg.input.value.trim();

      if (name.length < 1 || email.length < 3 || message.length < 1) {
        errBox.textContent = 'Lütfen ad soyad, geçerli bir e-posta ve mesajınızı girin.';
        errBox.style.display = 'block';
        return;
      }

      submit.disabled = true;
      submit.textContent = 'Gönderiliyor…';

      var msgText = 'Yeni İletişim Mesajı\nAd Soyad: ' + name + '\nE-posta: ' + email +
        (phone ? '\nTelefon: ' + phone : '') +
        '\nKonu: ' + subject + '\nMesaj: ' + message;

      var fields = {
        senderName: strField(name, 120),
        email: strField(email, 160),
        phone: strField(phone, 40),
        subject: strField(subject, 160),
        message: strField(message, 3000),
        read: { booleanValue: false },
        source: { stringValue: 'web' }
      };

      saveToCloud('messages', genDocId('msg'), fields).then(function () {
        clear(card);
        card.appendChild(el('span', 'status-ok', 'Mesajınız Kaydedildi'));
        var h = el('h3', '', 'Teşekkürler, ' + name + '!');
        h.style.margin = '12px 0 6px';
        card.appendChild(h);
        card.appendChild(el('p', '', 'Mesajınız doğrudan mağaza uygulamasına iletildi ve kaydedildi. En kısa sürede dönüş yapılacaktır.'));
        var btns = el('div', 'btn-stack');
        if (STORE.whatsappNumber) {
          var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent(msgText), 'btn-wa', '💬 WhatsApp ile de Bildir');
          wa.target = '_blank'; wa.rel = 'noopener noreferrer';
          btns.appendChild(wa);
        }
        var resetBtn = el('button', 'btn-outline', 'Yeni Mesaj Gönder');
        resetBtn.type = 'button';
        resetBtn.onclick = function () { renderMain(); };
        btns.appendChild(resetBtn);
        card.appendChild(btns);
        toast('Mesajınız doğrudan mağazaya kaydedildi!');
      }).catch(function (err) {
        submit.disabled = false;
        submit.textContent = '📨 Mesajı Gönder';
        errBox.textContent = (err && err.message ? err.message : 'Mesaj gönderilemedi.') + ' Lütfen tekrar deneyin veya WhatsApp üzerinden ulaşın.';
        errBox.style.display = 'block';
        if (STORE.whatsappNumber && !form.querySelector('.wa-fallback-btn')) {
          var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent(msgText), 'btn-wa wa-fallback-btn', '💬 WhatsApp ile Gönder');
          wa.style.marginTop = '10px';
          wa.target = '_blank'; wa.rel = 'noopener noreferrer';
          form.appendChild(wa);
        }
        toast('Mesaj kaydedilemedi, lütfen tekrar deneyin.');
      });
    };
    return card;
  }

  function renderHome(root) {
    var hero = el('section', 'hero');
    var hi = el('div', 'hero-inner');
    hi.appendChild(el('div', 'hero-pill', '✨ ' + STORE.brandName + ' • ' + (STORE.heroBadge || 'Resmi Online Mağaza')));
    hi.appendChild(el('h1', '', STORE.heroTitle));
    hi.appendChild(el('p', '', STORE.heroSubtitle));
    var actions = el('div', 'hero-actions');
    actions.appendChild(link(url('urunler/'), 'btn-primary', '🛒 ' + (STORE.heroButtonText || 'Ürünleri İncele')));
    actions.appendChild(link(url('iletisim/'), 'btn-ghost', '💬 ' + (STORE.heroSecondaryButtonText || 'İletişime Geç')));
    hi.appendChild(actions);
    var trust = el('div', 'trust-row');
    [
      STORE.trustBadge1 || 'İyzico Sanal POS & Havale / EFT',
      STORE.trustBadge2 || 'Hızlı WhatsApp Destek',
      STORE.trustBadge3 || '%100 Mobil Uyumlu',
    ].forEach(function (t) {
      if (t) trust.appendChild(el('span', '', '✓ ' + t));
    });
    hi.appendChild(trust);
    hero.appendChild(hi);
    root.appendChild(hero);

    if (STORE.banner) {
      var sw = el('div', 'showcase-wrap');
      var bImg = el('img', 'showcase-img');
      bImg.src = url(STORE.banner); bImg.alt = STORE.brandName;
      sw.appendChild(bImg);
      root.appendChild(sw);
    }

    var cont = el('div', 'container stack');

    // Symmetrical 3-column Features
    var fg = el('div', 'features-grid');
    [
      ['⚡', STORE.feature1Title || 'Hızlı & Kolay Sipariş', STORE.feature1Desc || 'Ürünleri sepete ekleyin, ödemenizi seçin ve tek tıkla siparişinizi tamamlayın.'],
      ['🛡️', STORE.feature2Title || 'Güvenli Ödeme Altyapısı', STORE.feature2Desc || 'İyzico Sanal POS veya Havale / EFT ile güvenle ödeyin.'],
      ['💬', STORE.feature3Title || '7/24 WhatsApp Destek', STORE.feature3Desc || 'Sağ alttaki sabit WhatsApp butonundan bize anında ulaşabilirsiniz.'],
    ].forEach(function (f) {
      var fc = el('div', 'card feature-card');
      fc.appendChild(el('div', 'feature-ico', f[0]));
      fc.appendChild(el('h3', '', f[1]));
      fc.appendChild(el('p', '', f[2]));
      fg.appendChild(fc);
    });
    cont.appendChild(fg);

    // Symmetrical Featured Products Section (max 4 on Home to avoid duplicating full catalog)
    var allProds = STORE.products || [];
    var featured = allProds.slice(0, 4);
    var sh = el('div', 'section-head');
    sh.appendChild(el('h2', '', STORE.productsSectionTitle || 'Öne Çıkan Ürünler'));
    sh.appendChild(el('p', '', STORE.productsSectionSubtitle || ''));
    cont.appendChild(sh);

    var grid = el('div', 'products-grid');
    featured.forEach(function (p) { grid.appendChild(makeProductCard(p)); });
    cont.appendChild(grid);

    if (allProds.length > 4) {
      var moreWrap = el('div');
      moreWrap.style.textAlign = 'center';
      moreWrap.style.marginTop = '8px';
      var moreBtn = link(url('urunler/'), 'btn-outline', 'Tüm Ürünleri Gör (' + allProds.length + ') →');
      moreBtn.style.maxWidth = '280px';
      moreWrap.appendChild(moreBtn);
      cont.appendChild(moreWrap);
    }

    // About Card
    var about = el('div', 'card page-card-accent');
    about.style.marginTop = '28px';
    about.appendChild(el('span', 'pill-badge', 'ℹ️ ' + (STORE.aboutBadge || 'Hakkımızda')));
    var at = el('h2', '', STORE.aboutTitle || 'Çözüm Üretiyoruz');
    at.style.margin = '12px 0 8px';
    about.appendChild(at);
    about.appendChild(el('p', 'pre-text', STORE.aboutContent));
    cont.appendChild(about);

    // Compact Contact CTA (full form lives solely on /iletisim/)
    var cta = el('div', 'card page-cta');
    cta.style.marginTop = '12px';
    var tx = el('div');
    tx.appendChild(el('h3', '', STORE.contactCtaTitle || 'Sorularınız mı var?'));
    tx.appendChild(el('p', '', STORE.contactCtaSubtitle || 'Teklif, destek veya bilgi almak için iletişim sayfamızdan bize hemen yazabilirsiniz.'));
    cta.appendChild(tx);
    cta.appendChild(link(url('iletisim/'), 'btn-primary', STORE.contactCtaButtonText || 'İletişime Geç'));
    cont.appendChild(cta);

    root.appendChild(cont);
  }

  function renderProducts(root) {
    root.appendChild(makeBanner(STORE.productsSectionTitle || 'Tüm Ürünler', STORE.productsSectionSubtitle || ''));
    var cont = el('div', 'container');
    var sw = el('div', 'field');
    var inp = el('input'); inp.type = 'search'; inp.placeholder = 'Ürün veya hizmet ara...'; inp.value = searchQuery;
    inp.oninput = function (e) { searchQuery = e.target.value; renderProductsGrid(grid); };
    sw.appendChild(inp); cont.appendChild(sw);

    var cats = ['Tümü'];
    (STORE.products || []).forEach(function (p) {
      if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category);
    });
    if (cats.length > 2) {
      var chipRow = el('div', 'chips');
      cats.forEach(function (cat) {
        var c = el('button', 'chip' + (activeCategory === cat ? ' active' : ''), cat);
        c.type = 'button';
        c.onclick = function () { activeCategory = cat; renderMain(); };
        chipRow.appendChild(c);
      });
      cont.appendChild(chipRow);
    }
    var grid = el('div', 'products-grid');
    renderProductsGrid(grid);
    cont.appendChild(grid);
    root.appendChild(cont);
  }

  function renderProductsGrid(grid) {
    clear(grid);
    var q = searchQuery.trim().toLowerCase();
    var list = (STORE.products || []).filter(function (p) {
      var catOk = activeCategory === 'Tümü' || p.category === activeCategory;
      var qOk = !q || p.name.toLowerCase().indexOf(q) !== -1 || p.description.toLowerCase().indexOf(q) !== -1;
      return catOk && qOk;
    });
    if (list.length === 0) {
      grid.appendChild(el('div', 'card', 'Aramanızla eşleşen ürün bulunamadı.'));
      return;
    }
    list.forEach(function (p) { grid.appendChild(makeProductCard(p)); });
  }

  function renderCart(root) {
    root.appendChild(makeBanner('Sepet', 'Siparişinizi tamamlamadan önce seçtiğiniz ürünleri kontrol edin.'));
    var cont = el('div', 'container stack');
    var lines = cartLines();
    if (lines.length === 0) {
      var empty = el('div', 'card');
      empty.style.textAlign = 'center';
      empty.appendChild(el('h3', '', 'Sepetiniz şu an boş'));
      empty.appendChild(el('p', 'product-desc', 'Ürünler sayfasından paket ekleyerek sipariş oluşturabilirsiniz.'));
      var eb = link(url('urunler/'), 'btn-primary', 'Ürünleri İncele');
      eb.style.maxWidth = '280px';
      empty.appendChild(eb);
      cont.appendChild(empty); root.appendChild(cont); return;
    }

    var total = 0;
    lines.forEach(function (line) {
      total += line.subtotal;
      var card = el('div', 'card');
      var row = el('div', 'cart-row');
      var img = el('img', 'cart-thumb');
      img.src = url(line.product.image || STORE.banner); img.alt = line.product.name;
      row.appendChild(img);

      var info = el('div', 'cart-info');
      info.appendChild(el('strong', '', line.product.name));
      info.appendChild(el('div', 'product-desc', formatTL(line.product.price)));
      var qb = el('div', 'qty-box');
      var minus = el('button', 'qty-btn', '−'); minus.onclick = function () { setQty(line.product.id, line.qty - 1); };
      var plus = el('button', 'qty-btn', '+'); plus.onclick = function () { setQty(line.product.id, line.qty + 1); };
      qb.appendChild(minus); qb.appendChild(el('span', 'qty-val', line.qty)); qb.appendChild(plus);
      info.appendChild(qb); row.appendChild(info);

      var del = el('button', 'btn-danger', 'Sil');
      del.onclick = function () { setQty(line.product.id, 0); toast('Ürün sepetten çıkarıldı'); };
      row.appendChild(del); card.appendChild(row); cont.appendChild(card);
    });

    var sum = el('div', 'card');
    var sh = el('h2', '', 'Toplam: ' + formatTL(total)); sh.style.margin = '0 0 14px';
    sum.appendChild(sh);
    sum.appendChild(link(url('siparis/'), 'btn-primary', 'Sipariş Formuna Geç'));
    cont.appendChild(sum);
    root.appendChild(cont);
  }

  function renderCheckout(root) {
    root.appendChild(makeBanner(
      STORE.checkoutBannerTitle || 'Ödeme ve Sipariş',
      STORE.checkoutBannerSubtitle || 'İyzico Sanal POS (Kredi / Banka Kartı) veya Havale / EFT ile güvenle sipariş verebilirsiniz.'
    ));
    var cont = el('div', 'container stack');
    var lines = cartLines();
    if (lines.length === 0) {
      var e = el('div', 'card');
      e.appendChild(el('p', '', 'Sepetiniz boş. Lütfen önce ürün ekleyin.'));
      e.appendChild(link(url('urunler/'), 'btn-primary', 'Ürünleri İncele'));
      cont.appendChild(e); root.appendChild(cont); return;
    }

    var total = lines.reduce(function (s, l) { return s + l.subtotal; }, 0);
    var sum = el('div', 'card');
    sum.appendChild(el('h3', '', 'Sipariş Özeti'));
    var summaryLines = [];
    lines.forEach(function (l) {
      var txt = l.product.name + ' - ' + l.qty + ' adet - ' + formatTL(l.subtotal);
      summaryLines.push(txt);
      sum.appendChild(el('div', '', txt));
    });
    var th = el('h2', '', 'Toplam: ' + formatTL(total)); th.style.margin = '12px 0 0';
    th.style.color = 'var(--blue-deep)'; sum.appendChild(th);
    cont.appendChild(sum);

    var formCard = el('form', 'card');
    formCard.appendChild(el('div', 'info-note', STORE.checkoutInfoNotice || 'Ana ödeme yöntemi olarak İyzico Sanal POS ile kart ödemesini veya ek seçenek olarak Havale / EFT yöntemini seçebilirsiniz.'));

    var errBox = el('div', 'info-note');
    errBox.style.display = 'none';
    errBox.style.background = 'var(--crimson-soft)';
    errBox.style.color = 'var(--crimson-dark)';
    formCard.appendChild(errBox);

    var g1 = el('div', 'field-grid two');
    var fName = makeField('Ad Soyad', 'text', 'customerName', 'Adınız ve soyadınız', true);
    var fEmail = makeField('E-posta', 'email', 'email', 'ornek@eposta.com', true);
    g1.appendChild(fName.wrap); g1.appendChild(fEmail.wrap); g1.style.marginBottom = '14px';

    var g2 = el('div', 'field-grid two');
    var fPhone = makeField('Telefon', 'tel', 'phone', STORE.phone || '05XX XXX XX XX', true);
    var fCity = makeField('Şehir', 'text', 'city', 'Örn: Kayseri', true);
    g2.appendChild(fPhone.wrap); g2.appendChild(fCity.wrap); g2.style.marginBottom = '14px';

    var fAddr = makeField('Adres', 'textarea', 'address', 'Açık adresiniz', true);
    var g3 = el('div', 'field-grid two');
    var fInvWrap = el('div', 'field');
    fInvWrap.appendChild(el('label', '', 'Fatura Tipi'));
    var fInv = el('select');
    ['Bireysel', 'Kurumsal'].forEach(function (v) { var o = el('option', '', v); o.value = v; fInv.appendChild(o); });
    fInvWrap.appendChild(fInv);
    var fTax = makeField('Vergi / TC', 'text', 'taxOrTc', 'İsteğe bağlı', false);
    g3.appendChild(fInvWrap); g3.appendChild(fTax.wrap); g3.style.marginBottom = '14px';

    var selectedPayment = (STORE.iyzicoEnabled !== false) ? 'İyzico Sanal POS' : 'Havale / EFT';
    var fPayWrap = el('div', 'field');
    fPayWrap.appendChild(el('label', '', 'Ödeme Yöntemi'));
    var iyzicoBox = el('div', 'info-note pre-text');
    var bankBox = el('div', 'info-note pre-text');
    var submitBtn = el('button', 'btn-primary', selectedPayment === 'İyzico Sanal POS' ? 'İyzico ile Ödemeye Geç' : 'Siparişi Oluştur');
    submitBtn.type = 'submit';

    var payOptions = [];
    if (STORE.iyzicoEnabled !== false) {
      payOptions.push({
        value: 'İyzico Sanal POS',
        title: '💳 İyzico Sanal POS (Kredi / Banka Kartı)',
        desc: 'Ana ödeme yöntemi • 3D Secure ile güvenli kart ödemesi'
      });
    }
    payOptions.push({
      value: 'Havale / EFT',
      title: '🏦 Havale / EFT',
      desc: 'Ek ödeme yöntemi • Banka hesabımıza havale ile ödeyin'
    });

    var payCards = [];
    function refreshPaymentUI() {
      payCards.forEach(function (item) {
        item.card.classList.toggle('selected', item.value === selectedPayment);
        item.radio.checked = item.value === selectedPayment;
      });
      var isIyzico = selectedPayment === 'İyzico Sanal POS';
      iyzicoBox.style.display = isIyzico ? 'block' : 'none';
      bankBox.style.display = (!isIyzico && STORE.bankInfo) ? 'block' : 'none';
      submitBtn.textContent = isIyzico ? '💳 İyzico ile Ödemeye Geç' : '🏦 Siparişi Oluştur (Havale / EFT)';
    }

    payOptions.forEach(function (opt) {
      var card = el('label', 'pay-option-card');
      var radio = el('input');
      radio.type = 'radio';
      radio.name = 'paymentMethod';
      radio.value = opt.value;
      radio.style.marginTop = '4px';
      var tx = el('div');
      tx.appendChild(el('strong', '', opt.title));
      tx.appendChild(el('small', '', opt.desc));
      card.appendChild(radio);
      card.appendChild(tx);
      card.onclick = function () {
        selectedPayment = opt.value;
        refreshPaymentUI();
      };
      fPayWrap.appendChild(card);
      payCards.push({ value: opt.value, card: card, radio: radio });
    });

    iyzicoBox.textContent = (STORE.iyzicoNoticeText || 'Kredi ve banka kartı ödemeleriniz İyzico Sanal POS altyapısı ile güvenle işlenir.') +
      ((STORE.iyzicoProxyUrl && STORE.iyzicoProxyUrl.indexOf('https://') === 0)
        ? '\nSipariş oluşturulduktan sonra güvenli İyzico ödeme ekranına yönlendirileceksiniz.'
        : '\nNot: İyzico sunucu adresi henüz tanımlanmadığı için siparişiniz kaydedilir ve ödeme bağlantısı için sizinle iletişime geçilir.');
    bankBox.textContent = STORE.bankInfo || '';

    var fNote = makeField('Sipariş Notu', 'textarea', 'note', 'Eklemek istediğiniz notlar', false);
    [g1, g2, fAddr.wrap, g3, fPayWrap, iyzicoBox, bankBox, fNote.wrap].forEach(function (w) { formCard.appendChild(w); });
    formCard.appendChild(submitBtn);
    refreshPaymentUI();

    formCard.onsubmit = function (ev) {
      ev.preventDefault();
      errBox.style.display = 'none';
      var customerName = fName.input.value.trim();
      var email = fEmail.input.value.trim();
      var phone = fPhone.input.value.trim();
      var city = fCity.input.value.trim();
      var address = fAddr.input.value.trim();
      var invoiceType = fInv.value === 'Kurumsal' ? 'Kurumsal' : 'Bireysel';
      var taxOrTc = fTax.input.value.trim();
      var paymentMethod = selectedPayment;
      var note = fNote.input.value.trim();

      if (customerName.length < 1 || email.length < 3 || phone.length < 1) {
        errBox.textContent = 'Lütfen ad soyad, geçerli bir e-posta ve telefon bilgilerinizi girin.';
        errBox.style.display = 'block';
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Sipariş kaydediliyor…';

      var safeTotal = Math.max(0, Math.min(100000000, Number(total) || 0));
      var orderNo = genOrderNo();
      var order = {
        orderNumber: orderNo,
        customerName: customerName,
        email: email,
        phone: phone,
        city: city,
        address: address,
        invoiceType: invoiceType,
        taxOrTc: taxOrTc,
        paymentMethod: paymentMethod,
        note: note,
        itemsSummary: summaryLines.join('\n'),
        totalAmount: safeTotal,
        status: 'Beklemede',
        createdAt: new Date().toLocaleString('tr-TR')
      };

      var waText = 'Yeni Sipariş: ' + order.orderNumber + '\nAd Soyad: ' + order.customerName +
        '\nTelefon: ' + order.phone + '\nE-posta: ' + order.email + '\nŞehir: ' + order.city +
        '\nAdres: ' + order.address + '\nFatura: ' + order.invoiceType +
        (order.taxOrTc ? ' (' + order.taxOrTc + ')' : '') +
        '\nÖdeme: ' + order.paymentMethod +
        (order.note ? '\nNot: ' + order.note : '') +
        '\nToplam: ' + formatTL(order.totalAmount) + '\n' + order.itemsSummary;

      var fields = {
        orderNumber: strField(order.orderNumber, 48),
        customerName: strField(order.customerName, 120),
        email: strField(order.email, 160),
        phone: strField(order.phone, 40),
        city: strField(order.city, 80),
        address: strField(order.address, 500),
        invoiceType: { stringValue: invoiceType },
        taxOrTc: strField(order.taxOrTc, 40),
        paymentMethod: strField(order.paymentMethod, 60),
        note: strField(order.note, 1000),
        itemsSummary: strField(order.itemsSummary, 2000),
        totalAmount: { doubleValue: safeTotal },
        status: { stringValue: 'Beklemede' },
        source: { stringValue: 'web' }
      };

      function showDone(extraNote, payRedirectUrl) {
        clear(cont);
        var done = el('div', 'card');
        done.appendChild(el('span', statusBadgeClass('Beklemede'), 'Siparişiniz Kaydedildi • Beklemede'));
        var h = el('h2', '', order.orderNumber); h.style.margin = '12px 0 6px';
        done.appendChild(h);
        done.appendChild(el('p', '', 'Siparişiniz doğrudan mağaza yönetim uygulamasına kaydedildi. Durumunuzu Sipariş Sorgula sayfasından canlı takip edebilirsiniz.'));
        if (extraNote) done.appendChild(el('div', 'info-note', extraNote));
        done.appendChild(el('div', 'pre-text', 'Müşteri: ' + order.customerName + '\nE-posta: ' + order.email + '\nTelefon: ' + order.phone + '\nÖdeme Yöntemi: ' + order.paymentMethod + '\nToplam: ' + formatTL(order.totalAmount) + '\n\n' + order.itemsSummary));

        var btns = el('div', 'btn-stack');
        if (payRedirectUrl && payRedirectUrl.indexOf('https://') === 0) {
          var payBtn = link(payRedirectUrl, 'btn-primary', '💳 İyzico Ödeme Sayfasına Git');
          payBtn.target = '_blank'; payBtn.rel = 'noopener noreferrer';
          btns.appendChild(payBtn);
        }
        if (STORE.whatsappNumber) {
          var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent(waText), 'btn-wa', '💬 WhatsApp ile de Bildir');
          wa.target = '_blank'; wa.rel = 'noopener noreferrer';
          btns.appendChild(wa);
        }
        var cp = el('button', 'btn-outline', '📋 Sipariş Özetini Kopyala');
        cp.type = 'button'; cp.onclick = function () { copyText(waText, 'Sipariş özeti kopyalandı'); };
        btns.appendChild(cp);
        if (STORE.email) {
          btns.appendChild(link('mailto:' + STORE.email + '?subject=' + encodeURIComponent('Yeni Sipariş ' + order.orderNumber) + '&body=' + encodeURIComponent(waText), 'btn-outline', '✉️ E-posta ile Gönder'));
        }
        btns.appendChild(link(url('siparis-sorgula/'), 'btn-outline', '🔍 Siparişimi Sorgula'));
        done.appendChild(btns);
        cont.appendChild(done);
        toast('Siparişiniz kaydedildi: ' + order.orderNumber);
      }

      sha256Hex(order.email).catch(function () { return ''; }).then(function (emailHash) {
        var savePromise;
        if (emailHash && /^[a-f0-9]{64}$/.test(emailHash)) {
          var statusFields = {
            orderNumber: strField(order.orderNumber, 48),
            emailHash: { stringValue: emailHash },
            status: { stringValue: 'Beklemede' },
            paymentMethod: strField(order.paymentMethod, 60),
            totalAmount: { doubleValue: safeTotal }
          };
          savePromise = saveOrderAndStatusToCloud(genDocId('ord'), fields, order.orderNumber, statusFields);
        } else {
          savePromise = saveToCloud('orders', genDocId('ord'), fields);
        }
        return savePromise;
      }).then(function () {
        var orders = getOrders(); orders.unshift(order); saveOrders(orders); saveCart([]);
        if (STORE.orderApiUrl && STORE.orderApiUrl.indexOf('https://') === 0) {
          fetch(STORE.orderApiUrl, {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(order)
          }).catch(function () {});
        }
        if (paymentMethod === 'İyzico Sanal POS' && STORE.iyzicoProxyUrl && STORE.iyzicoProxyUrl.indexOf('https://') === 0) {
          submitBtn.textContent = 'İyzico ödeme oturumu oluşturuluyor…';
          fetch(STORE.iyzicoProxyUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
              orderNumber: order.orderNumber,
              totalAmount: order.totalAmount,
              customerName: order.customerName,
              email: order.email,
              phone: order.phone,
              city: order.city,
              address: order.address,
              itemsSummary: order.itemsSummary
            })
          }).then(function (r) { return r.ok ? r.json() : null; })
            .then(function (data) {
              var payUrl = data && (data.paymentPageUrl || data.checkoutFormUrl || data.url);
              if (typeof payUrl === 'string' && payUrl.indexOf('https://') === 0) {
                showDone('İyzico güvenli ödeme sayfası hazır. Aşağıdaki butondan kart ödemenizi tamamlayabilirsiniz.', payUrl);
                window.location.href = payUrl;
              } else {
                showDone('Siparişiniz kaydedildi. İyzico ödeme bağlantısı alınamadı; Havale / EFT veya WhatsApp üzerinden ödemenizi tamamlayabilirsiniz.', '');
              }
            }).catch(function () {
              showDone('Siparişiniz kaydedildi. İyzico sunucusuna ulaşılamadı; Havale / EFT veya WhatsApp üzerinden ödemenizi tamamlayabilirsiniz.', '');
            });
        } else if (paymentMethod === 'İyzico Sanal POS') {
          showDone('Siparişiniz kaydedildi. İyzico ödeme sunucu adresi henüz tanımlanmadığı için kart ödeme bağlantısı mağaza tarafından paylaşılacaktır.', '');
        } else {
          showDone(STORE.bankInfo ? 'Havale / EFT açıklamasına ' + order.orderNumber + ' kodunu yazmayı unutmayın.' : '', '');
        }
      }).catch(function (err) {
        submitBtn.disabled = false;
        refreshPaymentUI();
        errBox.textContent = (err && err.message ? err.message : 'Sipariş kaydedilemedi.') + ' Sepetiniz korundu; lütfen tekrar deneyin veya WhatsApp üzerinden sipariş verin.';
        errBox.style.display = 'block';
        if (STORE.whatsappNumber && !formCard.querySelector('.wa-fallback-btn')) {
          var wa = link('https://wa.me/' + STORE.whatsappNumber + '?text=' + encodeURIComponent(waText), 'btn-wa wa-fallback-btn', '💬 WhatsApp ile Sipariş Ver');
          wa.style.marginTop = '10px';
          wa.target = '_blank'; wa.rel = 'noopener noreferrer';
          formCard.appendChild(wa);
        }
        toast('Sipariş kaydedilemedi, lütfen tekrar deneyin.');
      });
    };
    cont.appendChild(formCard);
    root.appendChild(cont);
  }

  function renderQuery(root) {
    root.appendChild(makeBanner(
      STORE.orderQueryTitle || 'Sipariş Sorgula',
      STORE.orderQuerySubtitle || 'Sipariş numaranız ve e-posta adresinizle canlı sipariş durumunuzu kontrol edin.'
    ));
    var cont = el('div', 'container stack');
    var card = el('form', 'card');
    var fNo = makeField('Sipariş No', 'text', 'orderNumber', 'ORAR-2026-1234', true);
    var fEm = makeField('E-posta', 'email', 'email', 'ornek@eposta.com', true);
    card.appendChild(fNo.wrap); card.appendChild(fEm.wrap);
    var btn = el('button', 'btn-primary', '🔍 Sorgula'); btn.type = 'submit'; card.appendChild(btn);
    var result = el('div');

    function renderQueryResult(data, isLive) {
      clear(result);
      var box = el('div', 'card');
      var st = data.status || 'Beklemede';
      box.appendChild(el('span', statusBadgeClass(st), st));
      var h = el('h3', '', data.orderNumber); h.style.margin = '10px 0 4px'; box.appendChild(h);
      var sourceNote = el('small', '', isLive ? '● Canlı veritabanı sonucu' : '○ Yerel cihaz kaydı (canlı güncelleme alınamadı)');
      sourceNote.style.color = 'var(--muted)'; sourceNote.style.display = 'block'; sourceNote.style.marginBottom = '10px';
      box.appendChild(sourceNote);
      var lines = [];
      if (data.updatedAtText) lines.push('Son Güncelleme: ' + data.updatedAtText);
      else if (data.createdAt) lines.push('Tarih: ' + data.createdAt);
      if (data.customerName) lines.push('Müşteri: ' + data.customerName);
      if (data.paymentMethod) lines.push('Ödeme Yöntemi: ' + data.paymentMethod);
      lines.push('Toplam: ' + formatTL(data.totalAmount));
      if (data.itemsSummary) lines.push('\n' + data.itemsSummary);
      box.appendChild(el('div', 'pre-text', lines.join('\n')));
      result.appendChild(box);
    }

    card.onsubmit = function (ev) {
      ev.preventDefault(); clear(result);
      var no = fNo.input.value.trim().toUpperCase().replace(/[^A-Z0-9_\-]/g, '');
      var em = fEm.input.value.trim().toLowerCase();
      if (!no || !em) return;
      var localOrders = getOrders();
      var localFound = localOrders.find(function (o) {
        return o.orderNumber.toUpperCase() === no && o.email.toLowerCase() === em;
      });
      btn.disabled = true;
      btn.textContent = 'Sorgulanıyor…';

      if (hasCloudConfig()) {
        var pid = encodeURIComponent(String(STORE.firebaseProjectId).trim());
        var dbId = encodeURIComponent(String(STORE.firestoreDatabaseId).trim());
        var uid = encodeURIComponent(String(STORE.storeOwnerUid).trim());
        var statusUrl = 'https://firestore.googleapis.com/v1/projects/' + pid + '/databases/' + dbId +
          '/documents/users/' + uid + '/orderStatus/' + encodeURIComponent(no);

        Promise.all([
          sha256Hex(em).catch(function () { return ''; }),
          fetch(statusUrl, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
        ]).then(function (res) {
          btn.disabled = false; btn.textContent = '🔍 Sorgula';
          var emailHash = res[0];
          var doc = res[1];
          if (doc && doc.fields) {
            var d = parseDocFields(doc);
            if (emailHash && d.emailHash === emailHash) {
              var liveStatus = d.status || 'Beklemede';
              var updatedAtText = '';
              if (doc.updateTime) {
                try { updatedAtText = new Date(doc.updateTime).toLocaleString('tr-TR'); } catch (e) {}
              }
              if (localFound) {
                localFound.status = liveStatus;
                saveOrders(localOrders);
              }
              renderQueryResult({
                orderNumber: d.orderNumber || no,
                status: liveStatus,
                paymentMethod: d.paymentMethod || (localFound ? localFound.paymentMethod : ''),
                totalAmount: Number(d.totalAmount) || (localFound ? localFound.totalAmount : 0),
                customerName: localFound ? localFound.customerName : '',
                itemsSummary: localFound ? localFound.itemsSummary : '',
                createdAt: localFound ? localFound.createdAt : '',
                updatedAtText: updatedAtText
              }, true);
              return;
            } else {
              var mismatch = el('div', 'card');
              mismatch.textContent = 'Sipariş numarası ile e-posta adresi eşleşmiyor. Lütfen kontrol edin.';
              result.appendChild(mismatch);
              return;
            }
          }
          if (localFound) {
            renderQueryResult(localFound, false);
          } else {
            var nf = el('div', 'card');
            nf.textContent = 'Bu bilgilerle eşleşen bir sipariş bulunamadı. Sipariş numaranızı ve e-posta adresinizi kontrol edin.';
            result.appendChild(nf);
          }
        }).catch(function () {
          btn.disabled = false; btn.textContent = '🔍 Sorgula';
          if (localFound) renderQueryResult(localFound, false);
          else {
            var errBox = el('div', 'card');
            errBox.textContent = 'Sipariş durumu şu an sorgulanamadı. Lütfen tekrar deneyin.';
            result.appendChild(errBox);
          }
        });
      } else {
        btn.disabled = false; btn.textContent = '🔍 Sorgula';
        if (localFound) renderQueryResult(localFound, false);
        else {
          var box = el('div', 'card');
          box.textContent = 'Bu cihazda eşleşen sipariş bulunamadı.';
          result.appendChild(box);
        }
      }
    };
    cont.appendChild(card); cont.appendChild(result); root.appendChild(cont);
  }

  function renderContact(root) {
    root.appendChild(makeBanner(
      STORE.contactBannerTitle || 'İletişim',
      STORE.contactBannerSubtitle || 'Sorularınız, teklif talepleriniz ve destek için bize hemen yazın.'
    ));
    var cont = el('div', 'container stack');
    var two = el('div', 'two-col');
    two.appendChild(makeContactInfoCard());
    two.appendChild(makeContactFormCard());
    cont.appendChild(two);

    var legal = el('div', 'card');
    legal.appendChild(el('h3', '', STORE.footerLegalTitle || 'Yasal Belgeler'));
    [
      ['KVKK Aydınlatma Metni', 'kvkk/'],
      ['Gizlilik Politikası', 'gizlilik-politikasi/'],
      ['Kullanım Şartları', 'kullanim-sartlari/'],
    ].forEach(function (pair) {
      var a = link(url(pair[1]), 'legal-row', pair[0]);
      a.appendChild(el('span', '', '→'));
      legal.appendChild(a);
    });
    cont.appendChild(legal);
    root.appendChild(cont);
  }

  function renderPage(root, title, subtitle, content) {
    root.appendChild(makeBanner(title, subtitle));
    var cont = el('div', 'container stack');
    var blocks = String(content || '').split(/\n{2,}/).map(function (b) { return b.trim(); }).filter(Boolean);
    if (blocks.length === 0) blocks = [String(content || '')];
    blocks.forEach(function (blk) {
      var card = el('div', 'card page-card-accent');
      card.appendChild(el('div', 'pre-text', blk));
      cont.appendChild(card);
    });
    var cta = el('div', 'card page-cta');
    var tx = el('div');
    tx.appendChild(el('h3', '', STORE.pageCtaTitle || 'Yardıma mı ihtiyacınız var?'));
    tx.appendChild(el('p', '', STORE.pageCtaSubtitle || 'Aklınızdaki sorular için iletişim formundan veya WhatsApp hattımızdan bize yazabilirsiniz.'));
    cta.appendChild(tx);
    cta.appendChild(link(url('iletisim/'), 'btn-primary', STORE.contactCtaButtonText || 'İletişime Geç'));
    cont.appendChild(cta);
    root.appendChild(cont);
  }

  function renderFooter() {
    var f = document.getElementById('footer'); clear(f);
    var grid = el('div', 'footer-grid');

    var col1 = el('div');
    col1.appendChild(el('h2', '', STORE.brandName));
    col1.appendChild(el('p', '', STORE.address));
    if (STORE.phone) col1.appendChild(el('p', '', '📞 ' + STORE.phone));
    if (STORE.email) col1.appendChild(el('p', '', '✉️ ' + STORE.email));
    grid.appendChild(col1);

    var col2 = el('div');
    col2.appendChild(el('h4', '', STORE.footerLinksTitle || 'Hızlı Bağlantılar'));
    var l1 = el('div', 'footer-links');
    [['Ana Sayfa', ''], ['Ürünler', 'urunler/'], ['Sipariş Sorgula', 'siparis-sorgula/'], ['İletişim', 'iletisim/']].forEach(function (pair) {
      l1.appendChild(link(url(pair[1]), 'footer-link', pair[0]));
    });
    (STORE.pages || []).forEach(function (pg) { l1.appendChild(link(pageHref(pg.slug), 'footer-link', pg.title)); });
    col2.appendChild(l1); grid.appendChild(col2);

    var col3 = el('div');
    col3.appendChild(el('h4', '', STORE.footerLegalTitle || 'Yasal Belgeler'));
    var l2 = el('div', 'footer-links');
    [['KVKK', 'kvkk/'], ['Gizlilik Politikası', 'gizlilik-politikasi/'], ['Kullanım Şartları', 'kullanim-sartlari/']].forEach(function (pair) {
      l2.appendChild(link(url(pair[1]), 'footer-link', pair[0]));
    });
    col3.appendChild(l2); grid.appendChild(col3);

    f.appendChild(grid);

    var bot = el('div', 'footer-bottom');
    bot.appendChild(el('div', '', STORE.copyrightText || ''));
    var badge = el('a', 'orar-brand-pill');
    badge.href = 'https://www.orar.tr';
    badge.target = '_blank';
    badge.rel = 'noopener noreferrer';
    var bi = el('img', 'orar-brand-logo');
    bi.src = url(STORE.logo || STORE.appIcon); bi.alt = STORE.brandName || 'Orar TR';
    badge.appendChild(bi);
    var bt = el('div', 'orar-brand-text');
    bt.appendChild(el('strong', '', STORE.brandName || 'Orar TR'));
    bt.appendChild(el('span', '', STORE.poweredByText || 'www.orar.tr'));
    badge.appendChild(bt);
    bot.appendChild(badge);
    f.appendChild(bot);
  }

  function buildDrawer() {
    var nav = document.getElementById('drawerNav'); clear(nav);
    [['Ana Sayfa', ''], ['Tüm Ürünler', 'urunler/'], ['Sepet', 'sepet/'], ['Sipariş Sorgula', 'siparis-sorgula/'], ['İletişim', 'iletisim/']].forEach(function (pair) {
      nav.appendChild(link(url(pair[1]), 'drawer-link', pair[0]));
    });
    (STORE.pages || []).forEach(function (pg) { nav.appendChild(link(pageHref(pg.slug), 'drawer-link', pg.title)); });
    [['KVKK', 'kvkk/'], ['Gizlilik Politikası', 'gizlilik-politikasi/'], ['Kullanım Şartları', 'kullanim-sartlari/']].forEach(function (pair) {
      nav.appendChild(link(url(pair[1]), 'drawer-link', pair[0]));
    });
  }

  function renderMain() {
    var root = document.getElementById('app'); clear(root);
    document.querySelectorAll('.bottom-nav .nav-item, .desktop-nav .desk-link').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === ROUTE);
    });
    if (ROUTE === 'home') renderHome(root);
    else if (ROUTE === 'products') renderProducts(root);
    else if (ROUTE === 'cart') renderCart(root);
    else if (ROUTE === 'checkout') renderCheckout(root);
    else if (ROUTE === 'query') renderQuery(root);
    else if (ROUTE === 'contact') renderContact(root);
    else if (ROUTE === 'legal:kvkk') renderPage(root, 'KVKK Aydınlatma Metni', STORE.brandName, STORE.legal.kvkk);
    else if (ROUTE === 'legal:privacy') renderPage(root, 'Gizlilik Politikası', STORE.brandName, STORE.legal.privacy);
    else if (ROUTE === 'legal:terms') renderPage(root, 'Kullanım Şartları', STORE.brandName, STORE.legal.terms);
    else if (ROUTE.indexOf('page:') === 0) {
      var slug = ROUTE.slice(5);
      var pg = (STORE.pages || []).find(function (x) { return x.slug === slug; });
      renderPage(root, pg ? pg.title : 'Sayfa', pg ? pg.subtitle : '', pg ? pg.content : 'Sayfa bulunamadı.');
    } else if (ROUTE === 'notfound') {
      var parts = (window.location.pathname || '').split('/').filter(Boolean);
      var lastSeg = (parts[parts.length - 1] || '').toLowerCase();
      var liveMatch = (STORE.pages || []).find(function (x) { return x.slug === lastSeg; });
      if (liveMatch) {
        renderPage(root, liveMatch.title, liveMatch.subtitle || '', liveMatch.content || '');
      } else {
        renderPage(root, 'Sayfa Bulunamadı', STORE.brandName, 'Aradığınız sayfa taşınmış veya kaldırılmış olabilir.');
      }
    } else renderHome(root);
  }

  document.getElementById('menuBtn').onclick = function () {
    document.getElementById('drawer').classList.add('open');
    document.getElementById('drawerBackdrop').classList.add('open');
  };
  function closeDrawer() {
    document.getElementById('drawer').classList.remove('open');
    document.getElementById('drawerBackdrop').classList.remove('open');
  }
  document.getElementById('drawerClose').onclick = closeDrawer;
  document.getElementById('drawerBackdrop').onclick = closeDrawer;

  updateChromeFromStore();
  updateCartBadge();
  buildDrawer();
  renderFooter();
  renderMain();
  syncLiveFromCloud();
  setInterval(function () {
    if (document.visibilityState === 'visible') syncLiveFromCloud();
  }, 5000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') syncLiveFromCloud();
  });
  window.addEventListener('focus', syncLiveFromCloud);
})();
