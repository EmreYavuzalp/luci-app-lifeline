// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Emre Yavuzalp
'use strict';
'require view';
'require uci';
'require ui';
'require fs';

function genPassword(len) {
	var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
	var out = '';
	var arr = new Uint8Array(len || 10);
	if (window.crypto && window.crypto.getRandomValues) {
		window.crypto.getRandomValues(arr);
		for (var i = 0; i < arr.length; i++)
			out += chars[arr[i] % chars.length];
	} else {
		for (var j = 0; j < (len || 10); j++)
			out += chars[Math.floor(Math.random() * chars.length)];
	}
	return out;
}

function nextFreeExt() {
	var used = {};
	uci.sections('lifeline', 'extension').forEach(function(s) {
		if (s.ext) used[String(s.ext)] = true;
	});
	for (var n = 191; n <= 999; n++) {
		if (!used[String(n)]) return String(n);
	}
	return '191';
}

function parseJsonSafe(str, fallback) {
	try {
		return JSON.parse(str || '');
	} catch (e) {
		return fallback;
	}
}

function copyText(text, btn) {
	var done = function() {
		if (!btn) return;
		var orig = btn.textContent;
		btn.textContent = _('Copied!');
		setTimeout(function() { btn.textContent = orig; }, 1200);
	};
	if (navigator.clipboard && navigator.clipboard.writeText) {
		navigator.clipboard.writeText(text).then(done).catch(function() {});
	} else {
		var ta = document.createElement('textarea');
		ta.value = text;
		document.body.appendChild(ta);
		ta.select();
		try { document.execCommand('copy'); done(); } catch (e) {}
		document.body.removeChild(ta);
	}
}

return view.extend({
	status: null,

	load: function() {
		return Promise.all([
			uci.load('lifeline'),
			fs.exec('/usr/libexec/lifeline', ['status']).then(function(res) {
				return parseJsonSafe(res.stdout, {
					running: false, enabled: false, asterisk_installed: false,
					lan_ip: '192.168.1.1', sip_port: 5070, contacts: {}
				});
			}).catch(function() {
				return {
					running: false, enabled: false, asterisk_installed: false,
					lan_ip: '192.168.1.1', sip_port: 5070, contacts: {}
				};
			})
		]);
	},

	showLinphoneModal: function(extObj) {
		var st = this.status || {};
		var server = uci.get('lifeline', 'main', 'bind_addr') || st.lan_ip || '192.168.1.1';
		var port = uci.get('lifeline', 'main', 'sip_port') || st.sip_port || '5070';
		// Omit the port only when it's the true SIP standard default
		// (5060) that a bare "server" URI already implies. Lifeline's own
		// default is 5070 specifically so it never collides with an
		// existing 5060 transport — hiding it here (as this used to do,
		// backwards) made Linphone fall back to 5060 when the copied
		// value was pasted in without a port, so it could never register.
		var serverDisplay = (String(port) === '5060') ? server : (server + ':' + port);
		var intercomCode = uci.get('lifeline', 'main', 'intercom_code') || '*97';
		var echoCode = uci.get('lifeline', 'main', 'echo_code') || '*99';

		function infoRow(label, val) {
			var copyBtn = E('button', {
				'class': 'btn',
				'style': 'margin-left:8px;padding:2px 8px;font-size:12px',
				'click': function() { copyText(String(val), copyBtn); }
			}, _('Copy'));
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td', 'style': 'font-weight:600;width:150px' }, label),
				E('td', { 'class': 'td' }, [
					E('code', { 'style': 'font-size:13px;padding:2px 6px' }, String(val)),
					copyBtn
				])
			]);
		}

		var summaryText =
			_('Linphone SIP Setup') + ' — ' + (extObj.name || extObj.ext) + '\n' +
			_('Username') + ': ' + extObj.ext + '\n' +
			_('Password') + ': ' + extObj.password + '\n' +
			_('SIP Domain / Server') + ': ' + serverDisplay + '\n' +
			_('Transport') + ': UDP\n' +
			_('Emergency All-Call') + ': ' + intercomCode + '\n' +
			_('Echo Self-Test') + ': ' + echoCode;

		var copyAllBtn = E('button', {
			'class': 'btn cbi-button-action',
			'click': function() { copyText(summaryText, copyAllBtn); }
		}, _('Copy All Info'));

		ui.showModal(_('Linphone Setup Info') + ' — ' + (extObj.name || extObj.ext), [
			E('p', {}, _('Open Linphone on the phone -> "Use SIP Account" -> enter the values below:')),
			E('table', { 'class': 'table' }, [
				infoRow(_('Display Name'), extObj.name || extObj.ext),
				infoRow(_('Username'), extObj.ext),
				infoRow(_('Password'), extObj.password),
				infoRow(_('SIP Domain / Server'), serverDisplay),
				infoRow(_('Transport'), 'UDP')
			]),
			E('div', { 'style': 'margin-top:12px;padding:10px;border:1px solid rgba(128,128,128,0.3);border-radius:6px;font-size:12px' }, [
				E('div', { 'style': 'font-weight:600;margin-bottom:4px' }, _('Quick Verification & Emergency Codes:')),
				E('div', {}, '• ' + _('Dial %s to test your microphone & speaker (Echo test).').format(echoCode)),
				E('div', {}, '• ' + _('Dial %s to ring ALL connected intercom phones at once (Emergency All-Call).').format(intercomCode)),
				E('div', {}, '• ' + _('On Android, set Linphone battery optimization to "Unrestricted" so incoming calls ring reliably.'))
			]),
			E('div', { 'class': 'right', 'style': 'margin-top:14px' }, [
				copyAllBtn,
				' ',
				E('button', { 'class': 'btn', 'click': ui.hideModal }, _('Close'))
			])
		]);
	},

	handleAddExtension: function() {
		var nameEl = document.getElementById('ei-new-name');
		var extEl = document.getElementById('ei-new-ext');
		var passEl = document.getElementById('ei-new-pass');

		var name = (nameEl.value || '').trim();
		var ext = (extEl.value || '').trim();
		var pass = (passEl.value || '').trim();

		if (!/^[0-9]{2,10}$/.test(ext))
			return ui.addNotification(null, E('p', _('Extension must be 2 to 10 digits (e.g. 191).')), 'warning');

		var dup = uci.sections('lifeline', 'extension').some(function(s) {
			return String(s.ext) === ext;
		});
		if (dup)
			return ui.addNotification(null, E('p', _('Extension %s already exists.').format(ext)), 'warning');

		if (!pass || pass.length < 4)
			return ui.addNotification(null, E('p', _('Password must be at least 4 characters.')), 'warning');

		var sec = uci.add('lifeline', 'extension');
		uci.set('lifeline', sec, 'name', name || ('Phone ' + ext));
		uci.set('lifeline', sec, 'ext', ext);
		uci.set('lifeline', sec, 'password', pass);
		uci.set('lifeline', sec, 'enabled', '1');

		// uci.save()/uci.apply() only persist the UCI config — they don't
		// regenerate the Asterisk pjsip/dialplan include files or reload
		// Asterisk, so a newly added phone silently stayed inactive until
		// "Save & Apply Intercom" was clicked separately. Running the
		// backend's own "apply" here makes Add/Delete take effect
		// immediately, same as that button does.
		return uci.save()
			.then(function() { return uci.apply(); })
			.then(function() { return fs.exec('/usr/libexec/lifeline', ['apply']); })
			.then(function() { location.reload(); });
	},

	handleDeleteExtension: function(secId, label) {
		if (!confirm(_('Remove extension %s?').format(label)))
			return;
		uci.remove('lifeline', secId);
		return uci.save()
			.then(function() { return uci.apply(); })
			.then(function() { return fs.exec('/usr/libexec/lifeline', ['apply']); })
			.then(function() { location.reload(); });
	},

	handleTestCall: function() {
		return fs.exec('/usr/libexec/lifeline', ['testcall'])
			.then(function(res) {
				var out = parseJsonSafe(res.stdout, { ok: false, error: res.stderr || 'Unknown error' });
				if (!out.ok)
					ui.addNotification(null, E('p', _('Test call failed: ') + (out.error || '')), 'danger');
				else
					ui.addNotification(null, E('p', _('Test call triggered — all registered phones should ring now.')), 'info');
			})
			.catch(function(err) {
				ui.addNotification(null, E('p', _('Error: ') + err), 'danger');
			});
	},

	handleSaveAndApply: function() {
		var enabled = document.getElementById('ei-enabled').checked ? '1' : '0';
		var sipPort = (document.getElementById('ei-sip-port').value || '5070').trim();
		var bindAddr = (document.getElementById('ei-bind-addr').value || '').trim();
		var video = document.getElementById('ei-video').checked ? '1' : '0';
		var intercomCode = (document.getElementById('ei-intercom-code').value || '*97').trim();
		var echoCode = (document.getElementById('ei-echo-code').value || '*99').trim();

		if (!/^[0-9]{2,5}$/.test(sipPort))
			return ui.addNotification(null, E('p', _('Invalid SIP port.')), 'warning');

		if (!uci.get('lifeline', 'main'))
			uci.add('lifeline', 'settings', 'main');

		uci.set('lifeline', 'main', 'enabled', enabled);
		uci.set('lifeline', 'main', 'sip_port', sipPort);
		if (bindAddr)
			uci.set('lifeline', 'main', 'bind_addr', bindAddr);
		else
			uci.unset('lifeline', 'main', 'bind_addr');
		uci.set('lifeline', 'main', 'video_passthrough', video);
		uci.set('lifeline', 'main', 'intercom_code', intercomCode);
		uci.set('lifeline', 'main', 'echo_code', echoCode);

		ui.showModal(_('Applying Configuration'), [
			E('p', { 'class': 'spinning' }, _('Generating Asterisk PJSIP configuration and restarting service...'))
		]);

		return uci.save()
			.then(function() { return uci.apply(); })
			.then(function() { return fs.exec('/usr/libexec/lifeline', ['apply']); })
			.then(function(res) {
				ui.hideModal();
				var out = parseJsonSafe(res.stdout, { ok: false, error: res.stderr || 'Unknown error' });
				if (!out.ok) {
					ui.addNotification(null, E('p', _('Apply failed: ') + (out.error || '')), 'danger');
				} else {
					ui.addNotification(null, E('p', _('Lifeline configuration applied.')), 'info');
					if (out.skipped && out.skipped.length) {
						ui.addNotification(null, E('p',
							_('These extension numbers already exist in the main phone system and were skipped: %s')
								.format(out.skipped.join(', '))), 'warning');
					}
					setTimeout(function() { location.reload(); }, 600);
				}
			})
			.catch(function(err) {
				ui.hideModal();
				ui.addNotification(null, E('p', _('Error: ') + err), 'danger');
			});
	},

	render: function(data) {
		var self = this;
		var st = data[1] || {};
		this.status = st;

		var enabled = uci.get('lifeline', 'main', 'enabled') === '1';
		var sipPort = uci.get('lifeline', 'main', 'sip_port') || '5070';
		var bindAddr = uci.get('lifeline', 'main', 'bind_addr') || '';
		var video = uci.get('lifeline', 'main', 'video_passthrough') !== '0';
		var intercomCode = uci.get('lifeline', 'main', 'intercom_code') || '*97';
		var echoCode = uci.get('lifeline', 'main', 'echo_code') || '*99';

		var extensions = uci.sections('lifeline', 'extension');
		var contacts = st.contacts || {};
		var onlineCount = 0;
		extensions.forEach(function(e) {
			if (contacts[String(e.ext)]) onlineCount++;
		});

		// st.running only reflects whether the shared Asterisk daemon
		// process exists — it can be true even while Lifeline itself is
		// turned off (e.g. another VoIP line keeps Asterisk running, or it
		// was started manually during testing). The badge must also check
		// "enabled", or it misleadingly shows RUNNING for a disabled
		// Lifeline with zero loaded extensions.
		var statusBadge = (st.running && enabled)
			? E('span', { 'style': 'background:#2e7d32;color:#fff;padding:3px 10px;border-radius:12px;font-weight:600;font-size:12px' }, _('RUNNING'))
			: E('span', { 'style': 'background:#757575;color:#fff;padding:3px 10px;border-radius:12px;font-weight:600;font-size:12px' }, _('STOPPED'));

		var banner = E('div', {
			'style': 'display:flex;flex-wrap:wrap;gap:16px;align-items:center;padding:12px 16px;margin-bottom:16px;border:1px solid rgba(128,128,128,0.3);border-radius:8px'
		}, [
			E('div', {}, [ E('strong', {}, _('Service: ')), statusBadge ]),
			E('div', {}, [ E('strong', {}, _('SIP Server: ')), E('code', {}, (bindAddr || st.lan_ip || '192.168.1.1') + ':' + sipPort) ]),
			E('div', {}, [ E('strong', {}, _('Online Phones: ')), String(onlineCount) + ' / ' + String(extensions.length) ]),
			E('div', {}, [ E('strong', {}, _('Emergency All-Call: ')), E('code', {}, intercomCode) ]),
			E('div', {}, [ E('strong', {}, _('Echo Test: ')), E('code', {}, echoCode) ]),
			(st.running && enabled && extensions.length) ? E('button', {
				'class': 'btn cbi-button-action',
				'title': _('Rings all registered phones at once, as if someone dialed the Emergency All-Call code — for testing without needing a real phone.'),
				'click': ui.createHandlerFn(self, 'handleTestCall')
			}, _('Test: Ring All Phones')) : E('span'),
			E('button', {
				'class': 'btn',
				'style': 'margin-left:auto',
				'click': function() { location.reload(); }
			}, _('Refresh'))
		]);

		var warnBox = !st.asterisk_installed
			? E('div', { 'class': 'alert-message warning' },
				_('Asterisk binary not found. Please install asterisk and asterisk-pjsip packages.'))
			: E('span');

		/* ---- Settings Section ---- */
		function formRow(label, control, help) {
			var fld = [ control ];
			if (help)
				fld.push(E('div', { 'style': 'font-size:11px;color:#888;margin-top:4px' }, help));
			return E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, label),
				E('div', { 'class': 'cbi-value-field' }, fld)
			]);
		}

		var settingsCard = E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, _('Intercom Server Settings')),
			formRow(_('Enable Lifeline'),
				E('input', { 'type': 'checkbox', 'id': 'ei-enabled', 'checked': enabled ? '' : null }),
				_('Runs a standalone local SIP server (Asterisk PJSIP) on this router with zero internet or GSM dependency.')),
			formRow(_('SIP Port (UDP)'),
				E('input', { 'type': 'text', 'id': 'ei-sip-port', 'class': 'cbi-input-text', 'value': sipPort, 'style': 'width:120px' }),
				_('Default: 5070')),
			formRow(_('Server IP Override (optional)'),
				E('input', { 'type': 'text', 'id': 'ei-bind-addr', 'class': 'cbi-input-text', 'value': bindAddr, 'placeholder': st.lan_ip || '192.168.1.1' }),
				_('Leave blank to automatically use the router LAN IP (%s).').format(st.lan_ip || '192.168.1.1')),
			formRow(_('Video Call Passthrough'),
				E('input', { 'type': 'checkbox', 'id': 'ei-video', 'checked': video ? '' : null }),
				_('Allows direct H.265 / VP9 / H.264 / VP8 video between Linphone clients with minimal router CPU usage.')),
			formRow(_('Emergency All-Call Code'),
				E('input', { 'type': 'text', 'id': 'ei-intercom-code', 'class': 'cbi-input-text', 'value': intercomCode, 'style': 'width:120px' }),
				_('Dialing this code rings all other extensions simultaneously (default: *97).')),
			formRow(_('Echo Self-Test Code'),
				E('input', { 'type': 'text', 'id': 'ei-echo-code', 'class': 'cbi-input-text', 'value': echoCode, 'style': 'width:120px' }),
				_('Dialing this code echoes your own voice back to verify audio setup (default: *99).')),
			E('div', { 'style': 'margin-top:12px' }, [
				E('button', {
					'class': 'btn cbi-button-save important',
					'click': ui.createHandlerFn(self, 'handleSaveAndApply')
				}, _('Save & Apply Intercom'))
			])
		]);

		/* ---- Extensions Table ---- */
		var rows = [
			E('tr', { 'class': 'tr table-titles' }, [
				E('th', { 'class': 'th' }, _('Extension')),
				E('th', { 'class': 'th' }, _('Name / Room')),
				E('th', { 'class': 'th' }, _('Password')),
				E('th', { 'class': 'th' }, _('Status')),
				E('th', { 'class': 'th right' }, _('Actions'))
			])
		];

		if (extensions.length === 0) {
			rows.push(E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td', 'colspan': '5', 'style': 'opacity:0.7;text-align:center;padding:14px' },
					_('No phones added yet. Add extensions below (e.g. 191, 192, 193), then click "Save & Apply Intercom".'))
			]));
		} else {
			extensions.forEach(function(e) {
				var contactIp = contacts[String(e.ext)];
				var badge = contactIp
					? E('span', { 'style': 'color:#2e7d32;font-weight:600' }, _('Online') + ' (' + contactIp + ')')
					: E('span', { 'style': 'opacity:0.6' }, _('Offline'));

				rows.push(E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td' }, E('strong', {}, e.ext || '')),
					E('td', { 'class': 'td' }, e.name || ''),
					E('td', { 'class': 'td' }, E('code', {}, e.password || '')),
					E('td', { 'class': 'td' }, badge),
					E('td', { 'class': 'td right', 'style': 'white-space:nowrap' }, [
						E('button', {
							'class': 'btn cbi-button-action',
							'click': function() { self.showLinphoneModal(e); }
						}, _('Linphone Info')),
						' ',
						E('button', {
							'class': 'btn cbi-button-remove',
							'click': function() { self.handleDeleteExtension(e['.name'], (e.name || '') + ' (' + e.ext + ')'); }
						}, _('Delete'))
					])
				]));
			});
		}

		/* ---- Add New Phone Form ---- */
		var newPassInput = E('input', {
			'type': 'text', 'id': 'ei-new-pass', 'class': 'cbi-input-text',
			'value': genPassword(10), 'style': 'width:150px'
		});
		var addRow = E('div', {
			'style': 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px;padding-top:12px;border-top:1px solid rgba(128,128,128,0.2)'
		}, [
			E('input', { 'type': 'text', 'id': 'ei-new-ext', 'class': 'cbi-input-text', 'value': nextFreeExt(), 'placeholder': '191', 'style': 'width:80px' }),
			E('input', { 'type': 'text', 'id': 'ei-new-name', 'class': 'cbi-input-text', 'placeholder': _('Name / Room (e.g. Living Room)'), 'style': 'width:220px' }),
			newPassInput,
			E('button', {
				'class': 'btn',
				'title': _('Generate random password'),
				'click': function() { newPassInput.value = genPassword(10); }
			}, _('Random')),
			E('button', {
				'class': 'btn cbi-button-add',
				'click': ui.createHandlerFn(self, 'handleAddExtension')
			}, _('Add Phone'))
		]);

		var extCard = E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, _('Phones / Extensions')),
			E('p', { 'style': 'opacity:0.75' },
				_('Add family members, rooms, or neighbors below. After adding or deleting phones, click "Save & Apply Intercom" above to activate changes.')),
			E('table', { 'class': 'table' }, rows),
			addRow
		]);

		return E('div', {}, [
			E('h2', {}, _('Lifeline — Offline Emergency SIP Intercom')),
			E('p', { 'style': 'opacity:0.75;margin-bottom:14px' },
				_('Local offline voice & video intercom over Wi-Fi / LAN using Asterisk PJSIP and Linphone. Keeps working even when external internet and GSM networks are down (use a 12V mini-UPS during power outages).')),
			warnBox,
			banner,
			extCard,
			settingsCard
		]);
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
