import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api_client.dart';
import '../core/live_updates.dart';
import '../core/display_text.dart';
import 'cluster_health_map.dart';
import 'report_detail_screen.dart';

class ReportMapScreen extends StatefulWidget {
  const ReportMapScreen({super.key, required this.api, this.tileProvider, this.active = true});
  final bool active;
  final ApiClient api;
  final TileProvider? tileProvider;
  @override
  State<ReportMapScreen> createState() => _ReportMapScreenState();
}

class _ReportMapScreenState extends State<ReportMapScreen>
    with LiveScreen<ReportMapScreen> {
  final _reportQuery = TextEditingController();
  final _map = MapController();
  final _mapKey = GlobalKey();
  bool _mapReady = false, _followReports = true, _tileError = false;
  int _tileVersion = 0;
  Map<String, dynamic>? _data;
  String _status = '', _health = '';
  String? _error;
  bool _loading = false;
  int _generation = 0;
  String _appliedQuery = '';
  bool _pending = false;
  @override
  void initState() {
    super.initState();
    watchChanges(widget.api, {'reports', 'clusters'}, _refresh);
    _load();
  }

  @override
  void dispose() {
    _reportQuery.dispose();
    _map.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant ReportMapScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) _refresh();
  }

  void _refresh() {
    if (!widget.active) return;
    if (_loading) {
      _pending = true;
      return;
    }
    _load(page: (_data?['page'] as num?)?.toInt() ?? 1, background: true);
  }

  Future<void> _load({int page = 1, bool background = false}) async {
    final generation = ++_generation;
    if (!background) {
      _appliedQuery = _reportQuery.text.trim();
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final data = await widget.api.reportMap(
        page: page,
        status: _status,
        health: _health,
        query: _appliedQuery,
      );
      if (!mounted || generation != _generation) return;
      setState(() {
        _data = data;
        _error = null;
      });
      if (!background) _fitReports();
    } catch (error) {
      if (!mounted || generation != _generation || background) return;
      setState(() {
        _data = null;
        _error = error is ApiException
            ? error.message
            : 'Could not load reports.';
      });
    } finally {
      if (mounted && generation == _generation) {
        if (_loading) setState(() => _loading = false);
        if (_pending) {
          _pending = false;
          _refresh();
        }
      }
    }
  }

  List<Map<String, dynamic>> get _items => (_data?['items'] as List? ?? [])
      .map((item) => Map<String, dynamic>.from(item as Map))
      .toList();

  void _fitReports() {
    if (!_mapReady || !_followReports) return;
    final points = _items.map(_point).whereType<LatLng>().toList();
    if (points.isEmpty) return;
    if (points.length == 1) {
      _map.move(points.first, 16);
    } else {
      _map.fitCamera(
        CameraFit.bounds(
          bounds: LatLngBounds.fromPoints(points),
          padding: const EdgeInsets.all(35),
          maxZoom: 16,
        ),
      );
    }
  }

  void _onTileError() {
    if (_tileError) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && !_tileError) setState(() => _tileError = true);
    });
  }

  LatLng? _point(Map item) {
    final lat = double.tryParse('${item['latitude']}'),
        lng = double.tryParse('${item['longitude']}');
    if (lat == null ||
        lng == null ||
        !lat.isFinite ||
        !lng.isFinite ||
        lat.abs() > 85.05112878 ||
        lng.abs() > 180) {
      return null;
    }
    return LatLng(lat, lng);
  }

  void _open(Map<String, dynamic> item) {
    Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => ReportDetailScreen(
          api: widget.api,
          reportId: int.parse('${item['id']}'),
        ),
      ),
    );
  }

  void _pin(Map<String, dynamic> item) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      constraints: BoxConstraints(
        maxWidth: 560,
        maxHeight: MediaQuery.sizeOf(context).height * .85,
      ),
      builder: (sheet) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Text(
                      '${item['report_code'] ?? 'Report'}',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  IconButton(
                    tooltip: 'Close',
                    onPressed: () => Navigator.pop(sheet),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              Text(
                item['status'] == 'pending'
                    ? 'Pending review'
                    : statusLabel(item['status']),
              ),
              const SizedBox(height: 8),
              Text(
                '${item['cluster_name'] ?? item['sitio_name'] ?? 'Location not named'}',
              ),
              const SizedBox(height: 12),
              Text(
                '${item['status'] == 'verified' ? 'Condition' : 'Suggested condition'}: ${item['display_health'] ?? item['final_health'] ?? item['suggested_health'] ?? 'Not recorded'}',
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () {
                  Navigator.pop(sheet);
                  _open(item);
                },
                child: const Text('View report'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    final located = items.where((item) => _point(item) != null).toList();
    final page = (_data?['page'] as num?)?.toInt() ?? 1,
        pages = (_data?['pages'] as num?)?.toInt() ?? 1;
    return Scaffold(
      appBar: AppBar(title: const Text('Report map')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            key: const ValueKey('map-report-search'),
            controller: _reportQuery,
            decoration: const InputDecoration(
              labelText: 'Find submitted reports',
              hintText: 'Site, barangay, species or report number',
              prefixIcon: Icon(Icons.filter_alt_outlined),
            ),
            onSubmitted: (_) {
              _followReports = true;
              _load();
            },
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  key: ValueKey('map-status-$_status'),
                  isExpanded: true,
                  initialValue: _status,
                  decoration: const InputDecoration(labelText: 'Review status'),
                  items:
                      {
                            '': 'All reports',
                            'pending': 'Pending',
                            'verified': 'Verified',
                            'rejected': 'Rejected',
                          }.entries
                          .map(
                            (entry) => DropdownMenuItem(
                              value: entry.key,
                              child: Text(entry.value),
                            ),
                          )
                          .toList(),
                  onChanged: (value) {
                    _status = value ?? '';
                    _load();
                  },
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: DropdownButtonFormField<String>(
                  isExpanded: true,
                  key: ValueKey('map-health-$_health'),
                  initialValue: _health,
                  decoration: const InputDecoration(labelText: 'Condition'),
                  items: ['', 'Healthy', 'Stressed', 'At Risk', 'Unknown']
                      .map(
                        (value) => DropdownMenuItem(
                          value: value,
                          child: Text(value.isEmpty ? 'All conditions' : value),
                        ),
                      )
                      .toList(),
                  onChanged: (value) {
                    _health = value ?? '';
                    _load();
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 12,
            runSpacing: 8,
            children: [
              FilledButton(
                onPressed: _loading
                    ? null
                    : () {
                        _followReports = true;
                        _load();
                      },
                child: const Text('Apply filters'),
              ),
              OutlinedButton(
                onPressed: () {
                  _reportQuery.clear();
                  setState(() {
                    _status = '';
                    _health = '';
                    _followReports = true;
                  });
                  _load();
                },
                child: const Text('Reset filters'),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (_loading) const LinearProgressIndicator(),
          if (_error != null)
            TextButton(onPressed: _load, child: Text('$_error Tap to retry.')),
          if (_loading) const Text('Loading reports...'),
          if (_data != null)
            Text(
              '${located.length} pins on this page · ${_data!['total'] ?? items.length} reports total · Page $page of $pages',
            ),
          const Text(
            'Tap a pin for details. Colors show condition; pending and rejected reports show the system suggestion.',
          ),
          const SizedBox(height: 8),
          SizedBox(
            key: _mapKey,
            height: 340,
            child: FlutterMap(
              mapController: _map,
              options: MapOptions(
                keepAlive: true,
                initialCenter: const LatLng(10.2833, 123.8833),
                initialZoom: 14,
                onMapReady: () {
                  _mapReady = true;
                  WidgetsBinding.instance.addPostFrameCallback((_) {
                    if (!mounted) return;
                    _fitReports();
                  });
                },
                onPositionChanged: (_, hasGesture) {
                  if (hasGesture) _followReports = false;
                },
                interactionOptions: const InteractionOptions(
                  flags: InteractiveFlag.all & ~InteractiveFlag.rotate,
                ),
              ),
              children: [
                TileLayer(
                  key: ValueKey(_tileVersion),
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'org.mangrooves.mobile',
                  tileProvider: widget.tileProvider,
                  errorTileCallback: (_, _, _) => _onTileError(),
                ),
                MarkerLayer(
                  markers: [
                    ...located.map(
                      (item) => Marker(
                        point: _point(item)!,
                        width: 48,
                        height: 48,
                        child: IconButton(
                          tooltip:
                              '${item['report_code']}: ${item['display_health']} · ${statusLabel(item['status'])}',
                          onPressed: () => _pin(item),
                          icon: Icon(
                            Icons.location_on,
                            color: ClusterHealthMap.healthColor(
                              '${item['display_health']}',
                            ),
                            size: 36,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                RichAttributionWidget(
                  attributions: [
                    TextSourceAttribution(
                      'OpenStreetMap contributors',
                      onTap: () async {
                        try {
                          await launchUrl(
                            Uri.parse(
                              'https://www.openstreetmap.org/copyright',
                            ),
                          );
                        } catch (_) {
                          // The attribution remains readable if no browser is available.
                        }
                      },
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (_tileError)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: [
                    const Text('Some map tiles could not load.'),
                    TextButton(
                      onPressed: () => setState(() {
                        _tileError = false;
                        _tileVersion++;
                      }),
                      child: const Text('Reload map'),
                    ),
                  ],
                ),
              ),
            ),
          Wrap(
            spacing: 12,
            children: ['Healthy', 'Stressed', 'At Risk', 'Unknown']
                .map(
                  (health) => Chip(
                    avatar: Icon(
                      Icons.circle,
                      size: 12,
                      color: ClusterHealthMap.healthColor(health),
                    ),
                    label: Text(health),
                  ),
                )
                .toList(),
          ),
          if (!_loading && _error == null && items.isEmpty)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Text('No reports match these filters.'),
            ),
          if (!_loading && items.length > located.length)
            Text(
              '${items.length - located.length} reports on this page have no map location.',
            ),
          for (final item in items)
            Card(
              child: ListTile(
                title: Text('${item['report_code'] ?? 'Report'}'),
                subtitle: Text(
                  '${statusLabel(item['status'])} · ${item['display_health']}\n${item['cluster_name'] ?? item['sitio_name'] ?? 'New site'}',
                ),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => _open(item),
              ),
            ),
          if (pages > 1)
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                IconButton(
                  tooltip: 'Previous page',
                  onPressed: !_loading && page > 1
                      ? () => _load(page: page - 1)
                      : null,
                  icon: const Icon(Icons.chevron_left),
                ),
                Text('$page / $pages'),
                IconButton(
                  tooltip: 'Next page',
                  onPressed: !_loading && page < pages
                      ? () => _load(page: page + 1)
                      : null,
                  icon: const Icon(Icons.chevron_right),
                ),
              ],
            ),
        ],
      ),
    );
  }
}
