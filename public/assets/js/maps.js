(() => {
    'use strict';

    const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (character) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;'
    })[character]);
    const healthColor = (health) => ({Healthy: '#2D5A27', Stressed: '#d49b16', 'At Risk': '#b42318', Unknown: '#6c757d'})[health] || '#6c757d';
    const clusterHref = (id) => {
        const target = new URL('cluster.php', window.location.href);
        target.searchParams.set('id', id);
        return target.href;
    };

    const createMap = (element, center = [10.2833, 123.8833], zoom = 14) => {
        if (!window.L || element._mangroovesMap) return element._mangroovesMap || null;
        const map = window.L.map(element, {zoomAnimation:false}).setView(center, zoom);
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 20,
            attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);
        element._mangroovesMap = map;
        return map;
    };

    const markerLayer = (map) => window.L.layerGroup().addTo(map);
    const popupOptions = (map) => ({minWidth: 120, maxWidth: Math.max(120, Math.min(280, map.getSize().x - 60)), autoPanPadding: [12, 12], autoPanPaddingTopLeft: [12, map.getSize().x < 420 ? 84 : 12]});
    const positionPinSummary = (map, tooltip) => {
        const element=tooltip.getElement(), size=map.getSize();
        if(!element)return;
        element.style.maxWidth=`${Math.max(120,Math.min(280,size.x-24))}px`;
        const point=map.latLngToContainerPoint(tooltip.getLatLng()), width=element.offsetWidth, height=element.offsetHeight;
        const left=Math.max(12,Math.min(size.x-width-12,point.x-width/2)), minTop=left<52?84:12;
        let top=point.y-height-12;
        if(top<minTop)top=point.y+12;
        top=Math.max(minTop,Math.min(size.y-height-12,top));
        tooltip.options.direction=top+height<=point.y?'top':'bottom';
        tooltip.options.offset=window.L.point(left+width/2-point.x,top-point.y+(tooltip.options.direction==='top'?height:0));
        element.style.setProperty('--pin-arrow-x',`${Math.max(12,Math.min(width-12,point.x-left))}px`);
        tooltip.update();
    };
    const renderClusters = (map, layer, clusters, preserveView = false) => {
        const selected = layer.getLayers().find(pin => pin.isPopupOpen())?.mgCluster;
        layer.clearLayers();
        const bounds = [];
        clusters.forEach((cluster) => {
            const lat = Number(cluster.latitude);
            const lng = Number(cluster.longitude);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
            bounds.push([lat, lng]);
            const color = healthColor(cluster.latest_health);
            const marker = window.L.circleMarker([lat, lng], {radius: 10, color: '#fff', weight: 2, fillColor: color, fillOpacity: 0.95}).addTo(layer);
            marker.mgCluster = cluster.id;
            marker.bindPopup(`<strong>${escapeHtml(cluster.name)}</strong><br>${escapeHtml(cluster.cluster_code)} · ${escapeHtml(cluster.barangay_name)}<br><span style="color:${color}">${escapeHtml(cluster.latest_health)}</span>${cluster.scientific_name ? `<br><em>${escapeHtml(cluster.scientific_name)}</em>` : ''}<br><a href="${escapeHtml(clusterHref(cluster.id))}">View mangrove timeline</a>`, popupOptions(map));
            const summary = document.createElement('span'); summary.textContent = `${cluster.name} · ${cluster.latest_health || 'Unknown'} · ${cluster.barangay_name || ''}`;
            marker.bindTooltip(summary, {className:'map-pin-summary', direction:'top', offset:[0,-8], opacity:1});
            marker.on('tooltipopen',event=>positionPinSummary(map,event.tooltip));
            marker.on('popupopen',()=>marker.closeTooltip());
            if (selected != null && selected === cluster.id) marker.openPopup();
            const pin = marker.getElement();
            if (pin) {
                pin.setAttribute('tabindex','0'); pin.setAttribute('role','button'); pin.setAttribute('aria-label',`${summary.textContent}. Open details`);
                pin.addEventListener('focus',()=>marker.openTooltip()); pin.addEventListener('blur',()=>marker.closeTooltip());
                pin.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();marker.closeTooltip();marker.openPopup();}});
            }
        });
        if (preserveView) return;
        if (bounds.length === 1) map.setView(bounds[0], 17);
        else if (bounds.length > 1) map.fitBounds(bounds, {padding: [30, 30], maxZoom: 17});
    };

    document.querySelectorAll('[data-cluster-map]').forEach(async (element) => {
        const map = createMap(element);
        if (!map) return;
        const layer = markerLayer(map);
        element._mangroovesLayer = layer;
        const parent = element.closest('[data-explore-map]');
        const endpoint = element.dataset.clustersUrl || parent?.dataset.clustersUrl;
        if (!endpoint) return;
        let loading = false, pending = false, previous;
        const load = async () => {
          if (loading) { pending = true; return; }
          loading = true;
          try {
            const response = await fetch(endpoint, {headers: {'Accept': 'application/json'}, credentials: 'same-origin'});
            const payload = await response.json();
            if (!response.ok || !payload.ok) throw new Error(payload.message || 'Map data is unavailable.');
            const value = JSON.stringify(payload.clusters);
            if (previous !== value) renderClusters(map, layer, payload.clusters, previous !== undefined);
            previous = value;
            element.parentElement.querySelector('[data-cluster-error]')?.remove();
          } catch (error) {
            if (previous === undefined && !element.parentElement.querySelector('[data-cluster-error]'))
                element.insertAdjacentHTML('afterend', `<div data-cluster-error class="alert alert-warning mt-2">${escapeHtml(error.message)}</div>`);
          } finally {
            loading = false;
            if (pending) { pending = false; void load(); }
          }
        };
        if (element.closest('#cluster-map')) {
            document.addEventListener('mg:invalidate', ({detail}) => {
                if (element.isConnected && detail.some(scope => ['clusters','resume'].includes(scope))) void load();
            });
        }
        await load();
    });

    document.querySelectorAll('[data-single-cluster-map]').forEach((element) => {
        const lat = Number(element.dataset.lat);
        const lng = Number(element.dataset.lng);
        const map = createMap(element, [lat, lng], 17);
        if (!map) return;
        const color = healthColor(element.dataset.health);
        window.L.circle([lat, lng], {radius: 75, color, fillColor: color, fillOpacity: 0.2}).addTo(map);
        window.L.circleMarker([lat, lng], {radius: 10, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1}).addTo(map).bindPopup(`<strong>${escapeHtml(element.dataset.name)}</strong><br>${escapeHtml(element.dataset.health)}`, popupOptions(map)).openPopup();
    });

    const explore = document.querySelector('[data-explore-map]');
    if (explore) {
        const mapElement = explore.querySelector('[data-cluster-map]');
        const form = explore.querySelector('[data-species-search-form]');
        const input = explore.querySelector('[data-species-search]');
        const results = explore.querySelector('[data-species-results]');
        const count = explore.querySelector('[data-species-count]');

        const showSpecies = async (speciesId) => {
            const map = mapElement?._mangroovesMap;
            const layer = mapElement?._mangroovesLayer;
            if (!map || !layer) return;
            const endpoint = new URL(explore.dataset.speciesUrl, window.location.href);
            endpoint.searchParams.set('species_id', speciesId);
            const response = await fetch(endpoint, {headers: {'Accept': 'application/json'}, credentials: 'same-origin'});
            const payload = await response.json();
            if (response.ok && payload.ok) renderClusters(map, layer, payload.clusters);
        };

        const speciesCard = (item) => `<article class="card border-0 shadow-sm" data-species-card data-species-id="${Number(item.id)}"><div class="card-body"><div class="d-flex justify-content-between gap-2"><div><h3 class="h6 mb-1"><em>${escapeHtml(item.scientific_name)}</em></h3><p class="mb-1">${escapeHtml(item.common_name)}</p></div><span class="badge ${item.iucn_code === 'VU' ? 'text-bg-warning' : 'text-bg-success'} align-self-start">${escapeHtml(item.iucn_code || 'N/A')}</span></div><p class="small text-body-secondary mb-2">${escapeHtml(item.local_name || 'No recorded local name')} · ${escapeHtml(item.family || 'Family unlisted')}</p><p class="small mb-2"><strong>${Number(item.cluster_count)}</strong> monitored cluster${Number(item.cluster_count) === 1 ? '' : 's'}${item.cluster_names ? `: ${escapeHtml(item.cluster_names)}` : ''}</p><button class="btn btn-sm btn-outline-success" type="button" data-show-species="${Number(item.id)}">Show on map</button></div></article>`;

        explore.addEventListener('click', (event) => {
            const button = event.target.closest('[data-show-species]');
            if (button) showSpecies(button.dataset.showSpecies).catch(() => {});
        });
        form?.addEventListener('submit', async (event) => {
            event.preventDefault();
            const endpoint = new URL(explore.dataset.speciesUrl, window.location.href);
            endpoint.searchParams.set('q', input.value.trim());
            results.setAttribute('aria-busy', 'true');
            try {
                const response = await fetch(endpoint, {headers: {'Accept': 'application/json'}, credentials: 'same-origin'});
                const payload = await response.json();
                if (!response.ok || !payload.ok) throw new Error(payload.message || 'Search failed.');
                results.innerHTML = payload.species.length ? payload.species.map(speciesCard).join('') : '<div class="text-center text-body-secondary py-5">No species matched your search.</div>';
                count.textContent = `${payload.species.length} result${payload.species.length === 1 ? '' : 's'}`;
                const url = new URL(window.location.href);
                input.value.trim() ? url.searchParams.set('q', input.value.trim()) : url.searchParams.delete('q');
                history.replaceState({}, '', url);
            } catch (error) {
                results.innerHTML = `<div class="alert alert-warning">${escapeHtml(error.message)}</div>`;
            } finally {
                results.removeAttribute('aria-busy');
            }
        });
    }

    const reportTable = document.querySelector('[data-report-table]');
    const modalElement = document.querySelector('[data-report-modal]');
    if (reportTable && modalElement && window.bootstrap) {
        const modal = window.bootstrap.Modal.getOrCreateInstance(modalElement);
        const body = modalElement.querySelector('[data-report-modal-body]');
        const openReport = async (id) => {
            body.innerHTML = '<div class="text-center py-5"><div class="spinner-border text-success" role="status"><span class="visually-hidden">Loading…</span></div></div>';
            modal.show();
            const endpoint = new URL(reportTable.dataset.detailUrl, window.location.href);
            endpoint.searchParams.set('id', id);
            try {
                const response = await fetch(endpoint, {headers: {'Accept': 'application/json'}, credentials: 'same-origin'});
                const payload = await response.json();
                if (!response.ok || !payload.ok) throw new Error(payload.message || 'Unable to load the report.');
                body.innerHTML = payload.html;
                const current = new URL(window.location.href);
                current.searchParams.set('id', id);
                history.replaceState({}, '', current);
            } catch (error) {
                body.innerHTML = `<div class="alert alert-danger mb-0">${escapeHtml(error.message)}</div>`;
            }
        };
        reportTable.addEventListener('click', (event) => {
            const button = event.target.closest('[data-view-report]');
            if (button) openReport(button.dataset.viewReport);
        });
        modalElement.addEventListener('hidden.bs.modal', () => {
            const current = new URL(window.location.href);
            current.searchParams.delete('id');
            history.replaceState({}, '', current);
        });
        if (reportTable.dataset.openReport) openReport(reportTable.dataset.openReport);
    }
})();
