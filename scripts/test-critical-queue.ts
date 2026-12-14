import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_PRIORITY_CONFIG,
  assessCriticalEmergencyQueue,
  hydrateTeamDefaults,
} from '../src/lib/criticalPriorityEngine.ts';
import type { RescueTeam, SOSRequest } from '../src/types.ts';

function makeCriticalReq(
  id: string,
  overrides: Partial<SOSRequest> = {},
  submittedAt: string = '2026-12-14T10:00:00.000Z'
): SOSRequest {
  return {
    id,
    citizenName: `Citizen ${id}`,
    phone: '+91 9800000001',
    peopleCount: 2,
    description: 'Flooded ground floor emergency.',
    medicalInfo: 'None reported',
    hasChildren: false,
    hasElderly: false,
    hasDisabled: false,
    preferredLanguage: 'en',
    urgency: 'Critical',
    status: 'Pending',
    city: 'Bengaluru',
    location: {
      label: 'Sector 2, Bengaluru',
      address: 'Sector 2, Bengaluru',
      sector: 'Sector 2',
      city: 'Bengaluru',
      x: 50,
      y: 50,
      lat: 12.9716,
      lng: 77.5946,
      source: 'gps',
      permissionGranted: true,
      isDeviceLocation: true,
    },
    submittedAt,
    isDemoRecord: false,
    timeline: [{ status: 'Pending', timestamp: submittedAt, note: 'SOS submitted' }],
    version: 1,
    ...overrides,
  };
}

function makeTeam(
  id: string,
  overrides: Partial<RescueTeam> = {}
): RescueTeam {
  return hydrateTeamDefaults({
    id,
    name: `Team ${id}`,
    category: 'Boat Rescue',
    availability: 'Available',
    operationalStatus: 'Ready',
    baseZone: 'Sector 2 · Central Pier',
    personnelCount: 5,
    isDemoRecord: false,
    city: 'Bengaluru',
    serviceAreas: ['Bengaluru', 'Sector 1', 'Sector 2', 'Sector 3'],
    lat: 12.9716,
    lng: 77.5946,
    equipment: ['inflatable_boat', 'life_jackets', 'stretcher', 'medical_trauma_kit', 'oxygen_supply'],
    skills: ['swift_water_rescue', 'boat_extraction', 'pediatric_elder_care', 'trauma_triage'],
    canCrossFloodedAccess: true,
    maxTravelDistanceKm: 35,
    maxConcurrentMissions: 1,
    activeMissionIds: [],
    version: 1,
    ...overrides,
  });
}

async function runUnitScenarios() {
  const nowMs = new Date('2026-12-14T10:10:00.000Z').getTime();

  // -----------------------------------------------------------------------
  // TEST 1: Two Critical requests arrive simultaneously
  // First submitted has 8 people, stable, no immediate life threat.
  // Second submitted has 2 people, elderly, immediate chest-high drowning danger.
  // Must rank Second #1 (NOT FIFO and NOT largest group automatically), and never downgrade #2.
  // -----------------------------------------------------------------------
  {
    const reqFirst = makeCriticalReq(
      'RM-T1-A',
      {
        peopleCount: 8,
        description: 'Water entered ground floor, waiting on upper floor, water level stable.',
        criticalAssessment: {
          immediateLifeThreat: false,
          worseningSpeed: 'stable',
          canEvacuateIndependently: true,
        },
      },
      '2026-12-14T10:05:00.000Z'
    );
    const reqSecond = makeCriticalReq(
      'RM-T1-B',
      {
        peopleCount: 2,
        hasElderly: true,
        description: 'Chest-high rising flood water inside house, grandmother cannot walk.',
        criticalAssessment: {
          immediateLifeThreat: true,
          worseningSpeed: 'rapid',
          canEvacuateIndependently: false,
        },
      },
      '2026-12-14T10:05:10.000Z'
    );
    const teams = [makeTeam('BT-T1')];
    const assessment = assessCriticalEmergencyQueue([reqFirst, reqSecond], teams, DEFAULT_PRIORITY_CONFIG, nowMs);

    assert.equal(assessment.items.length, 2);
    assert.equal(assessment.items[0].request.id, 'RM-T1-B');
    assert.equal(assessment.items[0].priorityRank, 1);
    assert.equal(assessment.items[1].request.id, 'RM-T1-A');
    assert.equal(assessment.items[1].priorityRank, 2);
    assert.equal(assessment.items[0].request.urgency, 'Critical');
    assert.equal(assessment.items[1].request.urgency, 'Critical');
    console.log('PASS [1]: Two Critical requests arrive simultaneously -> life-threat ranked #1, neither downgraded.');
  }

  // -----------------------------------------------------------------------
  // TEST 2: Five Critical requests arrive simultaneously
  // Tests deterministic ordering across all priority tiers simultaneously.
  // -----------------------------------------------------------------------
  {
    const r1 = makeCriticalReq('RM-T2-5', {
      peopleCount: 12,
      criticalAssessment: { immediateLifeThreat: false, worseningSpeed: 'stable', canEvacuateIndependently: true },
    }, '2026-12-14T10:05:00.000Z');
    const r2 = makeCriticalReq('RM-T2-4', {
      peopleCount: 3,
      hasChildren: true,
      criticalAssessment: { immediateLifeThreat: false, worseningSpeed: 'moderate', canEvacuateIndependently: false },
    }, '2026-12-14T10:05:05.000Z');
    const r3 = makeCriticalReq('RM-T2-3', {
      peopleCount: 4,
      criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'moderate', canEvacuateIndependently: true },
    }, '2026-12-14T10:05:08.000Z');
    const r4 = makeCriticalReq('RM-T2-2', {
      peopleCount: 3,
      hasElderly: true,
      criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false },
    }, '2026-12-14T10:05:12.000Z');
    const r5 = makeCriticalReq('RM-T2-1', {
      peopleCount: 6,
      hasChildren: true,
      hasElderly: true,
      criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false },
    }, '2026-12-14T10:05:15.000Z');

    const assessment = assessCriticalEmergencyQueue(
      [r1, r2, r3, r4, r5],
      [makeTeam('BT-A'), makeTeam('BT-B')],
      DEFAULT_PRIORITY_CONFIG,
      nowMs
    );
    assert.deepEqual(
      assessment.items.map((i) => i.request.id),
      ['RM-T2-1', 'RM-T2-2', 'RM-T2-3', 'RM-T2-4', 'RM-T2-5']
    );
    console.log('PASS [2]: Five Critical requests arrive simultaneously -> deterministic rank order verified.');
  }

  // -----------------------------------------------------------------------
  // TEST 3: One rescue team available for five Critical requests
  // Recommends #1 only; keeps #2-#5 in urgent queue, alerts command center,
  // and reassigns after #1 team completes mission.
  // -----------------------------------------------------------------------
  {
    const reqs = [
      makeCriticalReq('RM-T3-1', { peopleCount: 5, hasElderly: true, criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false } }, '2026-12-14T10:05:00.000Z'),
      makeCriticalReq('RM-T3-2', { peopleCount: 4, criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false } }, '2026-12-14T10:05:05.000Z'),
      makeCriticalReq('RM-T3-3', { peopleCount: 6, criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'moderate', canEvacuateIndependently: true } }, '2026-12-14T10:05:10.000Z'),
      makeCriticalReq('RM-T3-4', { peopleCount: 3, hasChildren: true, criticalAssessment: { immediateLifeThreat: false, worseningSpeed: 'rapid', canEvacuateIndependently: false } }, '2026-12-14T10:05:15.000Z'),
      makeCriticalReq('RM-T3-5', { peopleCount: 2, criticalAssessment: { immediateLifeThreat: false, worseningSpeed: 'stable', canEvacuateIndependently: true } }, '2026-12-14T10:05:20.000Z'),
    ];
    const singleTeam = makeTeam('BT-SOLO');
    const a1 = assessCriticalEmergencyQueue(reqs, [singleTeam], DEFAULT_PRIORITY_CONFIG, nowMs);

    assert.equal(a1.recommendedDispatchCount, 1);
    assert.equal(a1.items[0].recommendedTeam?.id, 'BT-SOLO');
    assert.equal(a1.items[0].assignmentStatus, 'Critical - Assignment Recommended');
    for (let i = 1; i < 5; i += 1) {
      assert.equal(a1.items[i].recommendedTeam, null);
      assert.equal(a1.items[i].assignmentStatus, 'Critical - Awaiting Assignment');
    }
    assert.equal(a1.unassignedAlerts.length, 4);

    // Simulate #1 rescued -> BT-SOLO becomes available again -> reassess -> RM-T3-2 recommended next
    const reqsAfterRescue = reqs.map((r) =>
      r.id === 'RM-T3-1' ? { ...r, status: 'Rescued' as const } : r
    );
    const a2 = assessCriticalEmergencyQueue(reqsAfterRescue, [singleTeam], DEFAULT_PRIORITY_CONFIG, nowMs + 60000);
    assert.equal(a2.items[0].request.id, 'RM-T3-2');
    assert.equal(a2.items[0].recommendedTeam?.id, 'BT-SOLO');
    assert.equal(a2.items[0].assignmentStatus, 'Critical - Assignment Recommended');
    console.log('PASS [3]: One team for five Critical requests -> #1 recommended, 4 queued/alerted, reassessment assigns #2 after release.');
  }

  // -----------------------------------------------------------------------
  // TEST 4: Three rescue teams available for five Critical requests
  // Recommends 3 distinct teams simultaneously for top 3; leaves 2 awaiting assignment.
  // -----------------------------------------------------------------------
  {
    const reqs = [
      makeCriticalReq('RM-T4-1', { peopleCount: 7, hasElderly: true, criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false } }, '2026-12-14T10:05:00.000Z'),
      makeCriticalReq('RM-T4-2', { peopleCount: 5, hasChildren: true, criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false } }, '2026-12-14T10:05:04.000Z'),
      makeCriticalReq('RM-T4-3', { peopleCount: 3, criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false } }, '2026-12-14T10:05:08.000Z'),
      makeCriticalReq('RM-T4-4', { peopleCount: 4, criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'moderate', canEvacuateIndependently: true } }, '2026-12-14T10:05:12.000Z'),
      makeCriticalReq('RM-T4-5', { peopleCount: 2, criticalAssessment: { immediateLifeThreat: false, worseningSpeed: 'stable', canEvacuateIndependently: true } }, '2026-12-14T10:05:16.000Z'),
    ];
    const teams = [makeTeam('BT-1'), makeTeam('BT-2'), makeTeam('BT-3')];
    const assessment = assessCriticalEmergencyQueue(reqs, teams, DEFAULT_PRIORITY_CONFIG, nowMs);

    assert.equal(assessment.recommendedDispatchCount, 3);
    const recommendedIds = assessment.items
      .slice(0, 3)
      .map((i) => i.recommendedTeam?.id)
      .filter(Boolean);
    assert.equal(new Set(recommendedIds).size, 3);
    assert.equal(assessment.items[3].recommendedTeam, null);
    assert.equal(assessment.items[4].recommendedTeam, null);
    assert.equal(assessment.unassignedAlerts.length, 2);
    console.log('PASS [4]: Three teams for five Critical requests -> 3 distinct simultaneous recommendations, 2 queued.');
  }

  // -----------------------------------------------------------------------
  // TEST 5: Two requests have equal urgency -> marked as equal-priority tie & escalated
  // -----------------------------------------------------------------------
  {
    const tieA = makeCriticalReq(
      'RM-TIE-A',
      {
        peopleCount: 4,
        hasChildren: true,
        criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false },
      },
      '2026-12-14T10:08:00.000Z'
    );
    const tieB = makeCriticalReq(
      'RM-TIE-B',
      {
        peopleCount: 4,
        hasChildren: true,
        criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false },
      },
      '2026-12-14T10:08:25.000Z'
    );

    // Single team -> tie must hold & escalate to Incident Commander
    const assessment = assessCriticalEmergencyQueue([tieA, tieB], [makeTeam('BT-TIE')], DEFAULT_PRIORITY_CONFIG, nowMs);
    assert.equal(assessment.equalPriorityTiesCount, 2);
    assert.equal(assessment.items[0].priorityRank, 1);
    assert.equal(assessment.items[1].priorityRank, 1);
    assert.equal(assessment.items[0].equalPriorityTie, true);
    assert.equal(assessment.items[1].equalPriorityTie, true);
    assert.equal(assessment.items[0].assignmentStatus, 'Critical - Escalated');
    assert.equal(assessment.items[1].assignmentStatus, 'Critical - Escalated');
    assert.equal(assessment.items[0].recommendedTeam, null);
    assert.equal(assessment.items[1].recommendedTeam, null);
    console.log('PASS [5]: Two equal-urgency requests -> flagged equalPriorityTie and escalated (Critical - Escalated).');
  }

  // -----------------------------------------------------------------------
  // TEST 6: New Critical request arrives while a team is already on a mission
  // -----------------------------------------------------------------------
  {
    const activeReq = makeCriticalReq('RM-ACTIVE', {
      status: 'Rescue In Progress',
      assignedTeamId: 'BT-BUSY',
    });
    const newReq = makeCriticalReq('RM-NEW-CRIT', {
      status: 'Pending',
      criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false },
    }, '2026-12-14T10:09:00.000Z');

    const busyTeam = makeTeam('BT-BUSY', {
      availability: 'Deployed',
      currentAssignmentId: 'RM-ACTIVE',
      activeMissionIds: ['RM-ACTIVE'],
    });
    const backupTeam = makeTeam('BT-FREE', { availability: 'Available' });

    const assessment = assessCriticalEmergencyQueue(
      [activeReq, newReq],
      [busyTeam, backupTeam],
      DEFAULT_PRIORITY_CONFIG,
      nowMs
    );
    const newItem = assessment.items.find((i) => i.request.id === 'RM-NEW-CRIT')!;
    assert.equal(newItem.recommendedTeam?.id, 'BT-FREE');
    const busyRejection = newItem.rejectedTeams.find((r) => r.teamId === 'BT-BUSY')!;
    assert.ok(busyRejection);
    assert.ok(busyRejection.reasons.some((r) => r.includes('Deployed') || r.includes('capacity')));
    console.log('PASS [6]: New Critical request while team is busy -> Deployed team blocked, available backup selected.');
  }

  // -----------------------------------------------------------------------
  // TEST 7: Suitable team unavailable because of equipment limitations
  // -----------------------------------------------------------------------
  {
    const waterCritical = makeCriticalReq('RM-EQ-1', {
      description: 'Submerged vehicle in chest-high flood water, family needs inflatable boat rescue and oxygen.',
      medicalInfo: 'Severe asthma breathing difficulty',
      criticalAssessment: {
        immediateLifeThreat: true,
        worseningSpeed: 'rapid',
        canEvacuateIndependently: false,
        waterDepthLevel: 'chest_or_above',
        requiredEquipment: ['inflatable_boat', 'oxygen_supply'],
      },
    });
    const groundOnlyTeam = makeTeam('GS-NO-BOAT', {
      category: 'Ground Support',
      equipment: ['high_clearance_4x4', 'stretcher'],
      skills: ['vertical_extraction'],
      canCrossFloodedAccess: false,
    });
    const capableBoatMedicTeam = makeTeam('BT-WITH-O2', {
      equipment: ['inflatable_boat', 'life_jackets', 'oxygen_supply', 'medical_trauma_kit'],
      skills: ['swift_water_rescue', 'trauma_triage'],
      canCrossFloodedAccess: true,
    });

    const aNoEquip = assessCriticalEmergencyQueue([waterCritical], [groundOnlyTeam], DEFAULT_PRIORITY_CONFIG, nowMs);
    assert.equal(aNoEquip.items[0].recommendedTeam, null);
    assert.equal(aNoEquip.items[0].assignmentStatus, 'Critical - Awaiting Assignment');
    assert.ok(
      aNoEquip.items[0].rejectedTeams[0].reasons.some((r) =>
        r.includes('Missing required equipment')
      )
    );

    const aWithEquip = assessCriticalEmergencyQueue(
      [waterCritical],
      [groundOnlyTeam, capableBoatMedicTeam],
      DEFAULT_PRIORITY_CONFIG,
      nowMs
    );
    assert.equal(aWithEquip.items[0].recommendedTeam?.id, 'BT-WITH-O2');
    console.log('PASS [7]: Team lacking required equipment rejected with explicit reason; equipped team matched.');
  }

  // -----------------------------------------------------------------------
  // TEST 8: Requests come from Davangere and Bengaluru simultaneously
  // -----------------------------------------------------------------------
  {
    const blrReq = makeCriticalReq('RM-BLR', {
      city: 'Bengaluru',
      description: 'Chest-high rising flood water in Bengaluru Sector 2.',
      location: {
        label: 'Sector 2, Bengaluru',
        address: 'Sector 2, Bengaluru',
        sector: 'Sector 2',
        city: 'Bengaluru',
        x: 50,
        y: 50,
        lat: 12.9716,
        lng: 77.5946,
        source: 'gps',
        permissionGranted: true,
        isDeviceLocation: true,
      },
      criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false, city: 'Bengaluru' },
    }, '2026-12-14T10:08:00.000Z');

    const dvgReq = makeCriticalReq('RM-DVG', {
      city: 'Davangere',
      description: 'Chest-high rising flood water near Tungabhadra canal, PJ Extension, Davangere.',
      location: {
        label: 'PJ Extension, Davangere',
        address: 'PJ Extension, Davangere',
        sector: 'PJ Extension',
        city: 'Davangere',
        x: 50,
        y: 50,
        lat: 14.4644,
        lng: 75.9218,
        source: 'gps',
        permissionGranted: true,
        isDeviceLocation: true,
      },
      criticalAssessment: { immediateLifeThreat: true, worseningSpeed: 'rapid', canEvacuateIndependently: false, city: 'Davangere' },
    }, '2026-12-14T10:08:02.000Z');

    const blrTeam = makeTeam('BLR-BT-1', {
      city: 'Bengaluru',
      serviceAreas: ['Bengaluru', 'Sector 2'],
      lat: 12.9716,
      lng: 77.5946,
    });
    const dvgTeam = makeTeam('DVG-BT-1', {
      city: 'Davangere',
      serviceAreas: ['Davangere', 'PJ Extension'],
      lat: 14.4644,
      lng: 75.9218,
    });

    // Notice blrReq & dvgReq have equal urgency across different cities — check city isolation per item
    const aOnlyDvgTeam = assessCriticalEmergencyQueue([blrReq, dvgReq], [dvgTeam], DEFAULT_PRIORITY_CONFIG, nowMs);
    const blrItem1 = aOnlyDvgTeam.items.find((i) => i.request.id === 'RM-BLR')!;
    assert.ok(
      blrItem1.rejectedTeams.some((r) => r.teamId === 'DVG-BT-1' && r.reasons.some((msg) => msg.includes('City mismatch')))
    );

    const aBothTeams = assessCriticalEmergencyQueue([blrReq, dvgReq], [blrTeam, dvgTeam], DEFAULT_PRIORITY_CONFIG, nowMs);
    const blrItem2 = aBothTeams.items.find((i) => i.request.id === 'RM-BLR')!;
    const dvgItem2 = aBothTeams.items.find((i) => i.request.id === 'RM-DVG')!;
    assert.equal(blrItem2.suitableAvailableTeams.map((c) => c.team.id).join(','), 'BLR-BT-1');
    assert.equal(dvgItem2.suitableAvailableTeams.map((c) => c.team.id).join(','), 'DVG-BT-1');
    console.log('PASS [8]: Simultaneous Davangere & Bengaluru requests isolated cleanly by city & service area.');
  }
}

async function runLiveHttpConcurrencyScenario() {
  // -----------------------------------------------------------------------
  // TEST 9: Live Express server HTTP + Simultaneous Concurrency Control Test
  // Spawns server.ts against an isolated temp DB directory and test port.
  // Verifies:
  //   - Two operators simultaneously trying to assign the same team -> 1 succeeds (200), 1 rejected (409)
  //   - CONCURRENCY_CONFLICT written to audit log
  //   - Downgrading a Critical SOS rejected with 400 CRITICAL_DOWNGRADE_FORBIDDEN
  //   - Simultaneous SOS POST submissions stored without loss
  // -----------------------------------------------------------------------
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reliefmesh-test-'));
  const port = 3311;
  const baseUrl = `http://127.0.0.1:${port}`;
  const tsxBin = path.resolve(process.cwd(), 'node_modules/.bin/tsx');

  const child = spawn(tsxBin, ['server.ts'], {
    cwd: process.cwd(),
    detached: true,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'production',
      RELIEFMESH_DB_DIR: tmpDir,
      OPERATOR_EMAIL: 'commander1@reliefmesh.test',
      OPERATOR_USERNAME: 'commander1',
      OPERATOR_PASSWORD: 'TestPassword123!',
    },
    stdio: 'ignore',
  });

  try {
    // Wait until /api/health responds
    let ready = false;
    for (let i = 0; i < 40; i += 1) {
      try {
        const res = await fetch(`${baseUrl}/api/health`);
        if (res.ok) {
          ready = true;
          break;
        }
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.ok(ready, 'Test Express server did not start within 10s');

    // Login Operator 1 & create Operator 2
    const login1Resp = await fetch(`${baseUrl}/api/auth/operator/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'commander1', password: 'TestPassword123!' }),
    });
    assert.equal(login1Resp.status, 200);
    const { token: token1 } = (await login1Resp.json()) as { token: string };

    const createOp2Resp = await fetch(`${baseUrl}/api/operator/accounts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token1}`,
      },
      body: JSON.stringify({
        name: 'Commander Two',
        email: 'commander2@reliefmesh.test',
        username: 'commander2',
        password: 'TestPassword123!',
      }),
    });
    assert.equal(createOp2Resp.status, 201);

    const login2Resp = await fetch(`${baseUrl}/api/auth/operator/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'commander2', password: 'TestPassword123!' }),
    });
    assert.equal(login2Resp.status, 200);
    const { token: token2 } = (await login2Resp.json()) as { token: string };

    // Submit 2 simultaneous Critical SOS requests in Davangere via HTTP POST /api/sos
    const [sosResA, sosResB] = await Promise.all([
      fetch(`${baseUrl}/api/sos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          citizenName: 'Asha Davangere',
          phone: '+91 9900112201',
          peopleCount: 4,
          description: 'Chest-high rising water in PJ Extension Davangere.',
          hasElderly: true,
          urgency: 'Critical',
          city: 'Davangere',
          criticalAssessment: {
            immediateLifeThreat: true,
            worseningSpeed: 'rapid',
            canEvacuateIndependently: false,
            city: 'Davangere',
          },
          location: {
            label: 'PJ Extension, Davangere',
            address: 'PJ Extension, Davangere',
            sector: 'PJ Extension',
            city: 'Davangere',
            lat: 14.4644,
            lng: 75.9218,
          },
        }),
      }),
      fetch(`${baseUrl}/api/sos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          citizenName: 'Ravi Davangere',
          phone: '+91 9900112202',
          peopleCount: 3,
          description: 'Rising flood water in Vidyanagar Davangere.',
          urgency: 'Critical',
          city: 'Davangere',
          criticalAssessment: {
            immediateLifeThreat: true,
            worseningSpeed: 'rapid',
            canEvacuateIndependently: false,
            city: 'Davangere',
          },
          location: {
            label: 'Vidyanagar, Davangere',
            address: 'Vidyanagar, Davangere',
            sector: 'Vidyanagar',
            city: 'Davangere',
            lat: 14.466,
            lng: 75.924,
          },
        }),
      }),
    ]);
    assert.equal(sosResA.status, 201);
    assert.equal(sosResB.status, 201);
    const sosA = ((await sosResA.json()) as { request: SOSRequest }).request;
    const sosB = ((await sosResB.json()) as { request: SOSRequest }).request;

    // Two administrators attempt to dispatch the SAME team (DVG-BT-01) simultaneously
    const [assignA, assignB] = await Promise.all([
      fetch(`${baseUrl}/api/operator/critical-queue/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token1}`,
        },
        body: JSON.stringify({
          requestId: sosA.id,
          teamId: 'DVG-BT-01',
          action: 'approve',
          expectedTeamVersion: 1,
        }),
      }),
      fetch(`${baseUrl}/api/operator/critical-queue/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token2}`,
        },
        body: JSON.stringify({
          requestId: sosB.id,
          teamId: 'DVG-BT-01',
          action: 'approve',
          expectedTeamVersion: 1,
        }),
      }),
    ]);

    const statuses = [assignA.status, assignB.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    // Verify zero duplicate assignment on DVG-BT-01 and CONCURRENCY_CONFLICT audit log entry
    const queueResp = await fetch(`${baseUrl}/api/operator/critical-queue`, {
      headers: { Authorization: `Bearer ${token1}` },
    });
    assert.equal(queueResp.status, 200);
    const queueData = (await queueResp.json()) as {
      teams: RescueTeam[];
      auditLogs: Array<{ action: string; teamId?: string }>;
    };
    const dvgBoat = queueData.teams.find((t) => t.id === 'DVG-BT-01')!;
    assert.equal(dvgBoat.availability, 'Deployed');
    assert.equal(dvgBoat.activeMissionIds?.length, 1);
    assert.ok(
      queueData.auditLogs.some((l) => l.action === 'CONCURRENCY_CONFLICT' && l.teamId === 'DVG-BT-01')
    );

    // Safety rule: Verify server forbids downgrading a Critical request
    const downgradeResp = await fetch(`${baseUrl}/api/operator/sos/${sosB.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token1}`,
      },
      body: JSON.stringify({ urgency: 'High' }),
    });
    assert.equal(downgradeResp.status, 400);

    console.log(
      'PASS [9]: Live simultaneous HTTP assignment -> 1x 200 OK, 1x 409 Conflict, audit logged, Critical downgrade forbidden (400).'
    );
  } finally {
    try {
      if (child.pid) {
        process.kill(-child.pid, 'SIGKILL');
      }
    } catch {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore cleanup errors
      }
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  console.log('Running ReliefMesh AI Critical Emergency Prioritization & Team Scheduling Tests...\n');
  await runUnitScenarios();
  await runLiveHttpConcurrencyScenario();
  console.log('\nALL 9 SCENARIO TESTS PASSED SUCCESSFULLY.');
  process.exit(0);
}

main().catch((err) => {
  console.error('\nTEST FAILURE:', err);
  process.exit(1);
});
