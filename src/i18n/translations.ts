import type {
  Language,
  RequestStatus,
  TeamAvailability,
  TeamCategory,
  UrgencyLevel,
  UserRole,
} from '../types';

export interface TranslationBundle {
  brandName: string;
  tagline: string;
  prototypeBadge: string;
  prototypeDisclaimerTitle: string;
  prototypeDisclaimerBody: string;
  roles: Record<UserRole, string>;
  guestRoleLabel: string;
  languageLabel: string;
  nav: {
    home: string;
    sos: string;
    voiceAssistant: string;
    track: string;
    operatorLogin: string;
    logout: string;
    command: string;
    map: string;
    teams: string;
    voiceNotes: string;
    citizenGroup: string;
    operationsGroup: string;
  };
  common: {
    submit: string;
    cancel: string;
    save: string;
    close: string;
    search: string;
    filter: string;
    all: string;
    reset: string;
    loading: string;
    yes: string;
    no: string;
    demoRecordTag: string;
    userRecordTag: string;
    viewDetails: string;
    backToHome: string;
    copyId: string;
    copied: string;
    people: string;
    children: string;
    elderly: string;
    disabled: string;
    medical: string;
    location: string;
    urgency: string;
    status: string;
    language: string;
    actions: string;
    noResults: string;
    requiredField: string;
  };
  languages: Record<Language, string>;
  urgency: Record<UrgencyLevel, string>;
  status: Record<RequestStatus, string>;
  statusExplanations: Record<RequestStatus, string>;
  teamCategories: Record<TeamCategory, string>;
  teamAvailability: Record<TeamAvailability, string>;
  home: {
    heroTitle: string;
    heroSubtitle: string;
    ctaEmergency: string;
    ctaVoice: string;
    ctaTrack: string;
    howItWorksTitle: string;
    howItWorksSteps: Array<{ title: string; desc: string }>;
    featuresTitle: string;
    features: Array<{ title: string; desc: string }>;
    instructionsTitle: string;
    instructions: string[];
    operationsPreviewTitle: string;
    operationsPreviewDesc: string;
    openCommandDemo: string;
    recentSavedTitle: string;
    recentSavedSubtitle: string;
  };
  sos: {
    title: string;
    subtitle: string;
    citizenName: string;
    citizenNamePlaceholder: string;
    phone: string;
    phonePlaceholder: string;
    peopleCount: string;
    description: string;
    descriptionPlaceholder: string;
    medicalInfo: string;
    medicalInfoPlaceholder: string;
    hasChildren: string;
    hasElderly: string;
    hasDisabled: string;
    preferredLanguage: string;
    urgencyLabel: string;
    locationTitle: string;
    shareLocationBtn: string;
    locationRequesting: string;
    locationGranted: string;
    locationNotGranted: string;
    locationDenied: string;
    locationDeniedInstructions: string;
    locationInsecureContext: string;
    locationCheckPermissionBtn: string;
    locationRetryBtn: string;
    locationUnavailable: string;
    locationUnsupported: string;
    locationTimeout: string;
    locationOffline: string;
    locationOfflineGpsCaptured: string;
    locationOfflineMapHint: string;
    locationClickMapPrompt: string;
    locationMapsKeyError: string;
    locationReverseGeocodeError: string;
    locationReverseGeocoding: string;
    locationPinHint: string;
    locationAreaLabel: string;
    locationAddressPlaceholder: string;
    locationSearchPlaceholder: string;
    locationSearchBtn: string;
    locationDetectedCoords: string;
    locationDetectedAddress: string;
    locationManualFallbackHint: string;
    locationConfirmBtn: string;
    locationConfirmedBadge: string;
    locationChangeBtn: string;
    submitSosBtn: string;
    submitting: string;
    successTitle: string;
    successSubtitle: string;
    yourRequestId: string;
    savedOnDeviceNote: string;
    trackNowBtn: string;
    submitAnotherBtn: string;
    errors: {
      nameRequired: string;
      phoneInvalid: string;
      peopleInvalid: string;
      descriptionRequired: string;
      locationRequired: string;
    };
  };
  voiceAssistant: {
    title: string;
    subtitle: string;
    micReady: string;
    micListening: string;
    micUnsupported: string;
    startListening: string;
    stopListening: string;
    speakResponseToggle: string;
    playLatestVoice: string;
    liveTranscriptLabel: string;
    liveTranscriptEmpty: string;
    aiResponseLabel: string;
    conversationHistory: string;
    textInputPlaceholder: string;
    sendMessageBtn: string;
    samplePromptLabel: string;
    samplePromptText: string;
    trySampleBtn: string;
    triageSummaryTitle: string;
    confirmSubmitSos: string;
    confirmNameLabel: string;
    confirmPhoneLabel: string;
    confirmLocationBtn: string;
    locationSharedTag: string;
    greetingMessage: string;
    speechErrorPrefix: string;
    aiErrorNotice: string;
    submittedBanner: string;
    editableTranscriptLabel: string;
    editableTranscriptHint: string;
    sendTranscriptBtn: string;
    readBackSummaryBtn: string;
    readingBackLabel: string;
    textFallbackToggle: string;
    voiceModeTab: string;
    confirmPromptTitle: string;
    confirmPromptCheckbox: string;
    manualAddressLabel: string;
    manualAddressPlaceholder: string;
    hasDisabledLabel: string;
  };
  track: {
    title: string;
    subtitle: string;
    inputPlaceholder: string;
    searchBtn: string;
    sampleIdsLabel: string;
    emptyDatabaseMessage: string;
    notFoundTitle: string;
    notFoundBody: string;
    requestIdLabel: string;
    currentStatusLabel: string;
    assignedTeamLabel: string;
    unassignedTeam: string;
    timelineTitle: string;
    latestUpdateLabel: string;
    peopleAffectedLabel: string;
    locationLabel: string;
    signedInCitizenLabel: string;
    switchCitizenLabel: string;
    myRequestsTitle: string;
    myRequestsSubtitle: string;
    selectAllLabel: string;
    selectedCountLabel: string;
    deleteSelectedBtn: string;
    deleteSingleBtn: string;
    confirmDeleteTitle: string;
    confirmDeleteBody: string;
    confirmDeleteHint: string;
    confirmDeleteBtn: string;
    deletingLabel: string;
    deletedSectionBtn: string;
    deletedSectionTitle: string;
    deletedEmpty: string;
    deletedAtLabel: string;
    restoreBtn: string;
    restoreAllBtn: string;
    otherOwnerReadonly: string;
    inspectBtn: string;
    phoneVerifyLabel: string;
    phoneVerifyPlaceholder: string;
    phoneVerifyHint: string;
    verificationError: string;
    deviceSavedBadge: string;
  };
  command: {
    title: string;
    subtitle: string;
    kpiTotal: string;
    kpiCritical: string;
    kpiHigh: string;
    kpiPending: string;
    kpiActive: string;
    kpiCompleted: string;
    searchPlaceholder: string;
    filterUrgency: string;
    filterStatus: string;
    sortBy: string;
    sortNewest: string;
    sortUrgency: string;
    sortPeople: string;
    tableHeaders: {
      id: string;
      citizen: string;
      people: string;
      description: string;
      urgency: string;
      medical: string;
      location: string;
      time: string;
      status: string;
      actions: string;
    };
    incidentDetailsTitle: string;
    aiSummaryTitle: string;
    generateAiSummary: string;
    generatingAiSummary: string;
    assignTeamTitle: string;
    selectTeam: string;
    assignTeamBtn: string;
    updateStatusTitle: string;
    updateStatusBtn: string;
    statusNotePlaceholder: string;
    deleteSelectedDemoBtn: string;
    confirmDeleteDemoTitle: string;
    confirmDeleteDemoBody: string;
    confirmDeleteDemoHint: string;
    addOperatorBtn: string;
    citizenVoiceNotesTitle: string;
    noVoiceNotesForIncident: string;
    openMapBtn: string;
    manageTeamsBtn: string;
    selectedDemoLabel: string;
  };
  map: {
    title: string;
    subtitle: string;
    prototypeNotice: string;
    legendTitle: string;
    shareDeviceLocation: string;
    deviceLocationActive: string;
    deviceLocationInactive: string;
    searchPlaceholder: string;
    filterAllUrgency: string;
    incidentPanelTitle: string;
    selectMarkerHint: string;
    teamsPanelTitle: string;
    sampleMarkerTag: string;
    deviceMarkerTag: string;
    inspectInCommand: string;
  };
  teams: {
    title: string;
    subtitle: string;
    filterCategory: string;
    filterAvailability: string;
    teamId: string;
    category: string;
    availability: string;
    currentAssignment: string;
    operationalStatus: string;
    baseZone: string;
    personnel: string;
    noneAssigned: string;
    assignToIncident: string;
    selectIncident: string;
    updateAvailability: string;
    confirmAssign: string;
    addTeamTitle: string;
    teamNamePlaceholder: string;
    baseZonePlaceholder: string;
    addTeamBtn: string;
  };
  voiceNotes: {
    title: string;
    subtitle: string;
    composerTitle: string;
    linkedRequest: string;
    senderRoleLabel: string;
    citizenSpeaker: string;
    operatorSpeaker: string;
    originalLanguageLabel: string;
    targetLanguageLabel: string;
    recordVoiceBtn: string;
    stopRecordingBtn: string;
    recordingInProgress: string;
    transcribeAudioBtn: string;
    transcribing: string;
    transcriptLabel: string;
    transcriptPlaceholder: string;
    sendNoteBtn: string;
    translateBtn: string;
    translating: string;
    originalMessageHeader: string;
    translatedMessageHeader: string;
    playOriginalAudio: string;
    playTranslatedAudio: string;
    generatingTts: string;
    noAudioNotice: string;
    micPermissionError: string;
  };
  auth: {
    fullNameLabel: string;
    emailLabel: string;
    phoneLabel: string;
    identifierOperatorLabel: string;
    usernameLabel: string;
    passwordLabel: string;
    signInBtn: string;
    operatorOnlyNote: string;
    operatorLoginTitle: string;
    operatorLoginSubtitle: string;
    operatorSignInBtn: string;
    operatorSetupTitle: string;
    operatorSetupSubtitle: string;
    operatorSetupBtn: string;
    addOperatorTitle: string;
    addOperatorSubtitle: string;
    createOperatorBtn: string;
    goToOperatorLogin: string;
    backToCitizenHome: string;
  };
  notifications: {
    sosSubmitted: string;
    statusUpdated: string;
    teamAssigned: string;
    teamAvailabilityUpdated: string;
    voiceNoteAdded: string;
    translationReady: string;
    locationShared: string;
    requestsDeleted: string;
    requestsRestored: string;
    deleteUnauthorized: string;
    signedIn: string;
    signedOut: string;
    operatorCreated: string;
    demoSosDeleted: string;
    teamAdded: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationBundle> = {
  en: {
    brandName: 'ReliefMesh AI',
    tagline: 'Intelligent Flood Emergency Response & Rescue Coordination',
    prototypeBadge: 'Interactive Prototype · No Real Emergency Dispatch',
    prototypeDisclaimerTitle: 'Prototype Demonstration Notice',
    prototypeDisclaimerBody:
      'ReliefMesh AI is an interactive flood emergency response prototype. Submitting an SOS request or sending messages in this application does not dispatch real emergency services or contact government authorities. Sample records shown are clearly labelled as demonstration data.',
    roles: {
      citizen: 'Citizen',
      operator: 'Rescue Operator',
    },
    guestRoleLabel: 'Citizen (No Login Required)',
    languageLabel: 'Language',
    nav: {
      home: 'Citizen Home',
      sos: 'SOS Portal',
      voiceAssistant: 'AI Voice Assistant',
      track: 'Track Request',
      operatorLogin: 'Rescue Operator Login',
      logout: 'Log Out',
      command: 'Command Center',
      map: 'Rescue Map',
      teams: 'Rescue Teams',
      voiceNotes: 'Voice Notes & Translation',
      citizenGroup: 'Citizen Services',
      operationsGroup: 'Rescue Operations',
    },
    common: {
      submit: 'Submit',
      cancel: 'Cancel',
      save: 'Save',
      close: 'Close',
      search: 'Search',
      filter: 'Filter',
      all: 'All',
      reset: 'Reset',
      loading: 'Loading...',
      yes: 'Yes',
      no: 'No',
      demoRecordTag: 'Sample Demo Record',
      userRecordTag: 'Citizen SOS Submission',
      viewDetails: 'View Details',
      backToHome: 'Back to Home',
      copyId: 'Copy ID',
      copied: 'Copied',
      people: 'People',
      children: 'Children present',
      elderly: 'Elderly present',
      disabled: 'Persons with disabilities',
      medical: 'Medical Info',
      location: 'Location',
      urgency: 'Urgency',
      status: 'Status',
      language: 'Language',
      actions: 'Actions',
      noResults: 'No matching records found.',
      requiredField: 'Required',
    },
    languages: {
      en: 'English',
      hi: 'हिन्दी (Hindi)',
      kn: 'ಕನ್ನಡ (Kannada)',
    },
    urgency: {
      Critical: 'Critical',
      High: 'High',
      Medium: 'Medium',
      Low: 'Low',
    },
    status: {
      Pending: 'Pending',
      Verified: 'Verified',
      Assigned: 'Assigned',
      'Rescue In Progress': 'Rescue In Progress',
      Rescued: 'Rescued',
      Cancelled: 'Cancelled',
    },
    statusExplanations: {
      Pending: 'Your SOS request has been received and is waiting for operator review.',
      Verified: 'An emergency operator has reviewed your details and confirmed priority.',
      Assigned: 'A dedicated rescue team has been assigned to your location.',
      'Rescue In Progress': 'The assigned rescue team is actively moving toward you for extraction.',
      Rescued: 'Everyone in this request has been safely evacuated or reached shelter.',
      Cancelled: 'This request has been marked cancelled and closed.',
    },
    teamCategories: {
      'Boat Rescue': 'Boat Rescue Teams',
      Medical: 'Medical Teams',
      'Ground Support': 'Ground Support Teams',
      'Helicopter Support': 'Helicopter Support Teams',
    },
    teamAvailability: {
      Available: 'Available',
      Deployed: 'Deployed',
      Standby: 'Standby',
      Maintenance: 'Maintenance',
    },
    home: {
      heroTitle: 'Fast, Accessible Flood Rescue Coordination in Your Language',
      heroSubtitle:
        'Report flood emergencies in seconds by form or voice in English, Hindi, or Kannada. Share your location easily and follow every rescue update from verification to safe evacuation.',
      ctaEmergency: 'Request Emergency Help',
      ctaVoice: 'Talk to AI Assistant',
      ctaTrack: 'Track My Request',
      howItWorksTitle: 'How ReliefMesh AI Works',
      howItWorksSteps: [
        {
          title: '1. Report by Form or Voice',
          desc: 'Describe your situation simply in English, Hindi, or Kannada. Elderly and injured citizens can speak directly to the AI assistant.',
        },
        {
          title: '2. Pin Your Location Safely',
          desc: 'Use one-tap location sharing or adjust the marker on the sector map without typing technical coordinates.',
        },
        {
          title: '3. AI Triage & Team Dispatch',
          desc: 'Rescue operators review urgency, medical needs, and assign Boat, Medical, Ground, or Helicopter teams immediately.',
        },
        {
          title: '4. Live Multilingual Updates',
          desc: 'Track your Request ID step by step and exchange translated voice notes with your rescue team.',
        },
      ],
      featuresTitle: 'Core Platform Capabilities',
      features: [
        {
          title: 'Accessible Citizen SOS Portal',
          desc: 'Large high-contrast buttons, simple questions, and automatic Request ID generation for instant tracking.',
        },
        {
          title: 'Voice-First AI Triage Assistant',
          desc: 'Understands spoken flood emergencies, checks for injuries, children, and elderly citizens, and summarizes for dispatch.',
        },
        {
          title: 'Operator Command & Sector Map',
          desc: 'Unified rescue queue with urgency filtering, AI incident briefs, and interactive operational marker inspection.',
        },
        {
          title: 'Cross-Language Voice Relay',
          desc: 'Preserves original citizen Kannada or Hindi audio and provides clear operator translations.',
        },
      ],
      instructionsTitle: 'Emergency Reporting Instructions for Citizens',
      instructions: [
        'Move to the highest safe floor or dry rooftop away from electrical panels before reporting.',
        'Include the total number of people needing rescue, and mention anyone who is injured, elderly, or a child.',
        'Allow browser location access if safe to do so, or tap the map preview to mark your neighborhood.',
        'Save or write down your unique Request ID (for example, RM-2026-1041) to check rescue status anytime.',
      ],
      operationsPreviewTitle: 'Authorized Rescue Operator Coordination',
      operationsPreviewDesc:
        'Verified Rescue Operators sign in with secure credentials to triage incoming citizen SOS requests, dispatch Boat, Medical, Ground, or Helicopter teams, and coordinate multilingual relief.',
      openCommandDemo: 'Rescue Operator Login',
      recentSavedTitle: 'Saved SOS Requests on This Device',
      recentSavedSubtitle: 'Your submitted SOS requests are remembered automatically here—no account needed.',
    },
    sos: {
      title: 'Emergency SOS Form (No Login Required)',
      subtitle:
        'Submit immediately—only your contact phone number and location are required so rescue teams can reach you.',
      citizenName: 'Your Name (Optional)',
      citizenNamePlaceholder: 'e.g., Lakshmi Devi (optional)',
      phone: 'Contact Phone Number',
      phonePlaceholder: 'e.g., +91 98450 11204',
      peopleCount: 'People Requiring Rescue',
      description: 'Emergency Description (Optional)',
      descriptionPlaceholder:
        'Example: Water entered the ground floor. Four of us are on the second floor and need boat evacuation.',
      medicalInfo: 'Medical Emergencies or Injuries (Optional)',
      medicalInfoPlaceholder:
        'Example: Mother has a leg injury and cannot walk, or someone needs insulin/oxygen.',
      hasChildren: 'Children need assistance',
      hasElderly: 'Elderly persons (60+) need assistance',
      hasDisabled: 'Persons with disabilities need assistance',
      preferredLanguage: 'Preferred Language',
      urgencyLabel: 'Situation Severity',
      locationTitle: 'Share or Select Your Location',
      shareLocationBtn: 'Detect My Location',
      locationRequesting: 'Detecting your current location...',
      locationGranted: 'Location permission granted (Device GPS captured)',
      locationNotGranted:
        'No location selected yet — click "Detect My Location", search an address, click/drag a pin on the map, or enter your village/landmark below.',
      locationDenied:
        'Location permission is blocked or denied. We will not ask again automatically — unblock location in your browser or select your location manually below.',
      locationDeniedInstructions:
        'To enable GPS: open your browser site permissions (lock or settings icon next to the address bar) -> set Location to "Allow" -> then click "Re-check Permission" or refresh the page. In Google AI Studio preview, ensure location permission is allowed for the preview frame.',
      locationInsecureContext:
        'Automatic GPS requires a secure HTTPS connection. Please open this app over HTTPS or enter/pin your location manually below.',
      locationCheckPermissionBtn: 'Re-check Permission',
      locationRetryBtn: 'Retry GPS Detection',
      locationUnavailable:
        'Location services appear disabled or unavailable on this device. Select your location on the map or enter your village/area manually.',
      locationUnsupported:
        'Your browser does not support automatic geolocation. Select your location on the map or enter your village/area manually.',
      locationTimeout:
        'Location detection timed out. You can retry GPS detection, click/drag on the map, or enter your village/area manually.',
      locationOffline:
        'Internet connection is unavailable. Online map tiles and street lookup cannot load — GPS will still be attempted, or you can mark the offline sector map and enter your village/landmark below.',
      locationOfflineGpsCaptured:
        'Offline mode: Device GPS coordinates captured! Automatic street lookup is unavailable offline — please add your village, town, or landmark below and confirm.',
      locationOfflineMapHint:
        'Click or drag the red SOS pin on the offline sector map to mark your area',
      locationClickMapPrompt:
        'Click anywhere on the map to drop a draggable rescue marker',
      locationMapsKeyError:
        'Google Maps could not load (API key missing, invalid, or quota reached). Use "Detect My Location", drag the fallback sector pin, or enter your address manually below.',
      locationReverseGeocodeError:
        'Could not convert coordinates to a street address automatically. Coordinates are saved — please enter or verify your village, area, or landmark below.',
      locationReverseGeocoding: 'Looking up readable address...',
      locationPinHint:
        'Click "Detect My Location", search for a place, click/drag the red marker on the map, or enter your village/landmark manually.',
      locationAreaLabel: 'Village, Town, Area, or Landmark',
      locationAddressPlaceholder:
        'Enter your village, town, street, apartment, or nearest flood landmark...',
      locationSearchPlaceholder: 'Search street, village, area, or landmark...',
      locationSearchBtn: 'Find',
      locationDetectedCoords: 'Coordinates',
      locationDetectedAddress: 'Detected Address',
      locationManualFallbackHint:
        'GPS or online map unavailable? Enter your village, town, area, or landmark above and optionally drop a pin on the sector map.',
      locationConfirmBtn: 'Confirm Selected Location',
      locationConfirmedBadge: 'Location confirmed for SOS dispatch',
      locationChangeBtn: 'Adjust Location',
      submitSosBtn: 'Submit SOS Request',
      submitting: 'Submitting Request...',
      successTitle: 'SOS Request Saved',
      successSubtitle:
        'Keep this Request ID safe. Your location and emergency details have been saved for tracking.',
      yourRequestId: 'Your Unique SOS Request ID',
      savedOnDeviceNote:
        'This Request ID is saved on this device automatically. If you close the page, return to Track Request anytime or enter this ID with your phone number.',
      trackNowBtn: 'Track My Request',
      submitAnotherBtn: 'Submit Another SOS',
      errors: {
        nameRequired: 'Please enter a valid name.',
        phoneInvalid: 'Please enter a valid contact phone number (at least 7 digits) for rescue follow-up.',
        peopleInvalid: 'Please enter at least 1 person needing rescue.',
        descriptionRequired: 'Please describe the situation.',
        locationRequired: 'A valid location is required. Use GPS, pick a point on the map, or enter your address.',
      },
    },
    voiceAssistant: {
      title: 'AI Voice Emergency Assistant',
      subtitle:
        'Speak naturally in English, Hindi, or Kannada—or type below. The assistant gathers key rescue details and prepares your SOS submission.',
      micReady: 'Microphone ready. Press Start Listening to speak.',
      micListening: 'Listening... speak clearly into your microphone.',
      micUnsupported:
        'Live browser speech recognition is not supported in this browser. Please use the text input below to talk to the AI assistant.',
      startListening: 'Start Listening',
      stopListening: 'Stop Listening',
      speakResponseToggle: 'Read AI responses aloud',
      playLatestVoice: 'Play Latest Reply',
      liveTranscriptLabel: 'Live Speech Transcript',
      liveTranscriptEmpty: 'Spoken words will appear here as you speak...',
      aiResponseLabel: 'Latest Assistant Guidance',
      conversationHistory: 'Conversation History',
      textInputPlaceholder: 'Type your emergency message here (or use microphone above)...',
      sendMessageBtn: 'Send',
      samplePromptLabel: 'Example Citizen Message:',
      samplePromptText:
        'Hello, I need emergency help. Flood water has entered my house. Four people are trapped upstairs. My mother is injured and cannot walk.',
      trySampleBtn: 'Test Example Message',
      triageSummaryTitle: 'Collected SOS Summary',
      confirmSubmitSos: 'Confirm & Submit SOS',
      confirmNameLabel: 'Citizen Name',
      confirmPhoneLabel: 'Contact Phone',
      confirmLocationBtn: 'Share My Location',
      locationSharedTag: 'Location Shared',
      greetingMessage:
        'Hello, I am the ReliefMesh emergency assistant. Please tell me what is happening, how many people need rescue, and if anyone is injured.',
      speechErrorPrefix: 'Microphone notice:',
      aiErrorNotice: 'AI processing error:',
      submittedBanner: 'SOS confirmed and logged with Request ID:',
      editableTranscriptLabel: 'Spoken Transcript (Edit before sending if needed)',
      editableTranscriptHint: 'Review or fix any misheard words before sending to the emergency assistant.',
      sendTranscriptBtn: 'Send to AI Assistant',
      readBackSummaryBtn: 'Read Collected Info Aloud',
      readingBackLabel: 'Reading summary aloud...',
      textFallbackToggle: 'Use Text SOS Form',
      voiceModeTab: 'Voice Assistant',
      confirmPromptTitle: 'Review & Confirm Before Sending SOS',
      confirmPromptCheckbox: 'I confirm these emergency details are accurate and ready for rescue teams.',
      manualAddressLabel: 'Area / Landmark (if GPS unavailable)',
      manualAddressPlaceholder: 'Enter street, building, or flood landmark...',
      hasDisabledLabel: 'Persons with disabilities',
    },
    track: {
      title: 'Track My SOS Request',
      subtitle: 'Check live rescue status with your Request ID and phone number, or view SOS requests saved on this device.',
      inputPlaceholder: 'Enter SOS ID (e.g., RM-2026-7K9M4P2X)',
      searchBtn: 'Verify & Track',
      sampleIdsLabel: 'Saved Request IDs:',
      emptyDatabaseMessage: 'No SOS requests found. Submit an SOS request to track its status.',
      notFoundTitle: 'No Matching Request Found',
      notFoundBody: 'No active SOS request matched that ID and verification details. Please check your Request ID and phone digits.',
      requestIdLabel: 'Request ID',
      currentStatusLabel: 'Current Status',
      assignedTeamLabel: 'Assigned Rescue Team',
      unassignedTeam: 'Not yet assigned — awaiting dispatch',
      timelineTitle: 'Rescue Progress Timeline',
      latestUpdateLabel: 'Latest Update',
      peopleAffectedLabel: 'People Affected',
      locationLabel: 'Reported Location',
      signedInCitizenLabel: 'Anonymous Device Session',
      switchCitizenLabel: 'No Login Required',
      myRequestsTitle: 'SOS Requests Saved on This Device',
      myRequestsSubtitle: 'Saved automatically in your browser so closing the tab does not lose your Request ID.',
      selectAllLabel: 'Select All',
      selectedCountLabel: 'selected',
      deleteSelectedBtn: 'Delete Selected',
      deleteSingleBtn: 'Delete',
      confirmDeleteTitle: 'Confirm SOS Deletion',
      confirmDeleteBody: 'Are you sure you want to remove the following SOS request(s) from your active list?',
      confirmDeleteHint: 'Only selected requests saved on this device are removed. You can restore them from Recently Deleted.',
      confirmDeleteBtn: 'Confirm Delete',
      deletingLabel: 'Deleting...',
      deletedSectionBtn: 'Recently Deleted',
      deletedSectionTitle: 'Recently Deleted Requests (Recoverable)',
      deletedEmpty: 'No deleted requests found on this device.',
      deletedAtLabel: 'Deleted on',
      restoreBtn: 'Restore',
      restoreAllBtn: 'Restore All',
      otherOwnerReadonly: 'Verified via Request ID + Phone Number (read-only status tracking)',
      inspectBtn: 'Track',
      phoneVerifyLabel: 'Phone Number (or last 4 digits)',
      phoneVerifyPlaceholder: 'Last 4+ digits of SOS phone',
      phoneVerifyHint: 'For citizen privacy, enter the phone number used on the SOS (unless saved on this browser).',
      verificationError: 'Phone digits did not match this SOS request. Check the number and try again.',
      deviceSavedBadge: 'Saved on this device',
    },
    command: {
      title: 'Rescue Operator Command Center',
      subtitle: 'Monitor incoming citizen SOS requests, inspect AI triage briefs, assign rescue teams, and update field statuses.',
      kpiTotal: 'Total SOS Requests',
      kpiCritical: 'Critical Cases',
      kpiHigh: 'High Priority',
      kpiPending: 'Pending Rescues',
      kpiActive: 'Active Operations',
      kpiCompleted: 'Completed Rescues',
      searchPlaceholder: 'Search by ID, citizen name, location, or medical note...',
      filterUrgency: 'All Urgencies',
      filterStatus: 'All Statuses',
      sortBy: 'Sort By',
      sortNewest: 'Newest First',
      sortUrgency: 'Highest Urgency',
      sortPeople: 'Most People Affected',
      tableHeaders: {
        id: 'Request ID',
        citizen: 'Citizen',
        people: 'People',
        description: 'Emergency Description',
        urgency: 'Urgency',
        medical: 'Medical Needs',
        location: 'Location',
        time: 'Submitted',
        status: 'Status',
        actions: 'Actions',
      },
      incidentDetailsTitle: 'Incident Command Details',
      aiSummaryTitle: 'AI Emergency Triage Brief',
      generateAiSummary: 'Refresh AI Brief',
      generatingAiSummary: 'Analyzing with Gemini...',
      assignTeamTitle: 'Assign Rescue Team',
      selectTeam: 'Select a rescue team...',
      assignTeamBtn: 'Assign Team',
      updateStatusTitle: 'Update Rescue Status',
      updateStatusBtn: 'Update Status',
      statusNotePlaceholder: 'Optional field update note for citizen timeline...',
      deleteSelectedDemoBtn: 'Delete Selected Demo SOS',
      confirmDeleteDemoTitle: 'Delete Selected Test/Demo SOS Records',
      confirmDeleteDemoBody: 'Only selected test/demo SOS records will be permanently removed. Genuine citizen SOS requests remain protected.',
      confirmDeleteDemoHint: 'Selected test/demo SOS IDs:',
      addOperatorBtn: 'Add Rescue Operator',
      citizenVoiceNotesTitle: 'Linked Citizen Voice Notes & Translations',
      noVoiceNotesForIncident: 'No voice notes linked to this SOS request yet.',
      openMapBtn: 'Open Rescue Map',
      manageTeamsBtn: 'Manage Rescue Teams',
      selectedDemoLabel: 'demo selected',
    },
    map: {
      title: 'Operational Flood Rescue Map',
      subtitle:
        'Interactive sector prototype displaying sample demonstration incidents, citizen device location (when permitted), and team staging zones.',
      prototypeNotice:
        'Operational Rescue Map: User-submitted SOS markers appear at their exact saved coordinates. Records marked "Sample Demo Marker" are simulated training incidents.',
      legendTitle: 'Urgency Legend',
      shareDeviceLocation: 'Share My Device Location',
      deviceLocationActive: 'Device Location Active',
      deviceLocationInactive: 'Device Location Not Shared',
      searchPlaceholder: 'Search sector, ID, or citizen...',
      filterAllUrgency: 'All Priorities',
      incidentPanelTitle: 'Selected Incident Details',
      selectMarkerHint: 'Select any incident marker on the map to inspect details, urgency, and assigned team.',
      teamsPanelTitle: 'Staged & Deployed Teams',
      sampleMarkerTag: 'Sample Demo Marker',
      deviceMarkerTag: 'Your Shared Location',
      inspectInCommand: 'Open in Command Center',
    },
    teams: {
      title: 'Rescue Team Management',
      subtitle: 'Coordinate Boat Rescue, Medical, Ground Support, and Helicopter Support units across flood sectors.',
      filterCategory: 'All Categories',
      filterAvailability: 'All Availability',
      teamId: 'Team ID',
      category: 'Category',
      availability: 'Availability',
      currentAssignment: 'Current Assignment',
      operationalStatus: 'Operational Status',
      baseZone: 'Staging Zone',
      personnel: 'Personnel',
      noneAssigned: 'Unassigned',
      assignToIncident: 'Assign to Incident',
      selectIncident: 'Select SOS incident...',
      updateAvailability: 'Availability',
      confirmAssign: 'Confirm Assignment',
      addTeamTitle: 'Register New Rescue Team',
      teamNamePlaceholder: 'Team name (e.g., West Basin Boat Unit 03)',
      baseZonePlaceholder: 'Staging zone (e.g., Sector 2 · North Weir)',
      addTeamBtn: 'Register Rescue Team',
    },
    voiceNotes: {
      title: 'Multilingual Voice Notes & Translation',
      subtitle:
        'Bridge language barriers between citizens and rescue operators. Original transcripts are always preserved alongside labelled translations.',
      composerTitle: 'Record or Compose Voice Note',
      linkedRequest: 'Linked SOS Request',
      senderRoleLabel: 'Speaking As',
      citizenSpeaker: 'Citizen',
      operatorSpeaker: 'Rescue Operator',
      originalLanguageLabel: 'Original Spoken Language',
      targetLanguageLabel: 'Operator / Team Preferred Language',
      recordVoiceBtn: 'Record Voice Note',
      stopRecordingBtn: 'Stop Recording',
      recordingInProgress: 'Recording audio...',
      transcribeAudioBtn: 'Transcribe Recorded Audio with AI',
      transcribing: 'Transcribing audio...',
      transcriptLabel: 'Original Message Transcript',
      transcriptPlaceholder: 'Record audio above and transcribe, or type message in the original language...',
      sendNoteBtn: 'Send & Translate Note',
      translateBtn: 'Translate to Selected Language',
      translating: 'Translating...',
      originalMessageHeader: 'Original Message (Preserved)',
      translatedMessageHeader: 'Translated Transcript',
      playOriginalAudio: 'Play Original Audio',
      playTranslatedAudio: 'Play Translated Speech',
      generatingTts: 'Generating audio...',
      noAudioNotice: 'No recorded microphone clip attached; using speech synthesis / AI audio playback.',
      micPermissionError: 'Microphone access was denied or unavailable in this browser.',
    },
    auth: {
      fullNameLabel: 'Full Name',
      emailLabel: 'Email Address',
      phoneLabel: 'Mobile Phone Number',
      identifierOperatorLabel: 'Operator Email or Username',
      usernameLabel: 'Operator Username',
      passwordLabel: 'Password',
      signInBtn: 'Sign In',
      operatorOnlyNote: 'Citizens do not need an account or login. Only authorized Rescue Operators sign in here.',
      operatorLoginTitle: 'Rescue Operator Login',
      operatorLoginSubtitle: 'Authorized personnel only. Sign in with your Rescue Operator email or username and password to access the Command Center.',
      operatorSignInBtn: 'Sign In to Command Center',
      operatorSetupTitle: 'Initial Rescue Operator Setup',
      operatorSetupSubtitle: 'No Rescue Operator account exists yet. Create the first authorized Rescue Operator account now. This setup locks automatically once created.',
      operatorSetupBtn: 'Create Initial Operator & Enter Command Center',
      addOperatorTitle: 'Provision New Rescue Operator Account',
      addOperatorSubtitle: 'Create credentials for another authorized Rescue Operator. Passwords must be at least 8 characters.',
      createOperatorBtn: 'Create Operator Account',
      goToOperatorLogin: 'Are you a Rescue Operator? Go to Operator Login',
      backToCitizenHome: 'Need emergency help? Return to Citizen Home (No Login Needed)',
    },
    notifications: {
      sosSubmitted: 'SOS request logged successfully.',
      statusUpdated: 'Incident status updated.',
      teamAssigned: 'Rescue team assigned to incident.',
      teamAvailabilityUpdated: 'Team availability updated.',
      voiceNoteAdded: 'Voice note saved to communication log.',
      translationReady: 'Translation completed.',
      locationShared: 'Device location captured.',
      requestsDeleted: 'Selected SOS request(s) removed.',
      requestsRestored: 'SOS request restored to your active list.',
      deleteUnauthorized: 'You are not authorized to modify another citizen’s SOS request.',
      signedIn: 'Signed in successfully.',
      signedOut: 'Logged out securely.',
      operatorCreated: 'New Rescue Operator account created.',
      demoSosDeleted: 'Selected test/demo SOS records deleted.',
      teamAdded: 'New rescue team registered.',
    },
  },

  hi: {
    brandName: 'ReliefMesh AI',
    tagline: 'बुद्धिमान बाढ़ आपातकालीन प्रतिक्रिया और बचाव समन्वय',
    prototypeBadge: 'इंटरैक्टिव प्रोटोटाइप · वास्तविक आपातकालीन डिस्पैच नहीं',
    prototypeDisclaimerTitle: 'प्रोटोटाइप प्रदर्शन सूचना',
    prototypeDisclaimerBody:
      'ReliefMesh AI एक इंटरैक्टिव बाढ़ आपातकालीन प्रतिक्रिया प्रोटोटाइप है। इस ऐप में SOS अनुरोध जमा करने या संदेश भेजने से वास्तविक आपातकालीन सेवाएं या सरकारी सहायता नहीं भेजी जाती। दिखाए गए नमूना रिकॉर्ड स्पष्ट रूप से प्रदर्शन डेटा के रूप में चिह्नित हैं।',
    roles: {
      citizen: 'नागरिक',
      operator: 'बचाव ऑपरेटर',
    },
    guestRoleLabel: 'नागरिक (बिना लॉगिन)',
    languageLabel: 'भाषा',
    nav: {
      home: 'नागरिक होम',
      sos: 'SOS सहायता फॉर्म',
      voiceAssistant: 'AI वॉयस असिस्टेंट',
      track: 'अनुरोध ट्रैक करें',
      operatorLogin: 'बचाव ऑपरेटर लॉगिन',
      logout: 'लॉग आउट',
      command: 'कमांड सेंटर',
      map: 'बचाव मानचित्र',
      teams: 'बचाव दल',
      voiceNotes: 'वॉयस नोट्स व अनुवाद',
      citizenGroup: 'नागरिक सेवाएं',
      operationsGroup: 'बचाव संचालन',
    },
    common: {
      submit: 'जमा करें',
      cancel: 'रद्द करें',
      save: 'सहेजें',
      close: 'बंद करें',
      search: 'खोजें',
      filter: 'फ़िल्टर',
      all: 'सभी',
      reset: 'रीसेट',
      loading: 'लोड हो रहा है...',
      yes: 'हाँ',
      no: 'नहीं',
      demoRecordTag: 'नमूना डेमो रिकॉर्ड',
      userRecordTag: 'नागरिक SOS अनुरोध',
      viewDetails: 'विवरण देखें',
      backToHome: 'होम पर वापस जाएं',
      copyId: 'ID कॉपी करें',
      copied: 'कॉपी किया गया',
      people: 'लोग',
      children: 'बच्चे मौजूद हैं',
      elderly: 'बुजुर्ग मौजूद हैं',
      disabled: 'दिव्यांगजन मौजूद हैं',
      medical: 'चिकित्सा जानकारी',
      location: 'स्थान',
      urgency: 'गंभीरता',
      status: 'स्थिति',
      language: 'भाषा',
      actions: 'कार्रवाई',
      noResults: 'कोई मेल खाने वाला रिकॉर्ड नहीं मिला।',
      requiredField: 'आवश्यक',
    },
    languages: {
      en: 'English (अंग्रेज़ी)',
      hi: 'हिन्दी',
      kn: 'ಕನ್ನಡ (कन्नड़)',
    },
    urgency: {
      Critical: 'अति गंभीर',
      High: 'उच्च प्राथमिकता',
      Medium: 'मध्यम',
      Low: 'कम',
    },
    status: {
      Pending: 'लंबित',
      Verified: 'सत्यापित',
      Assigned: 'टीम नियुक्त',
      'Rescue In Progress': 'बचाव कार्य जारी',
      Rescued: 'सुरक्षित बचाया गया',
      Cancelled: 'रद्द किया गया',
    },
    statusExplanations: {
      Pending: 'आपका SOS अनुरोध प्राप्त हो गया है और ऑपरेटर की समीक्षा की प्रतीक्षा में है।',
      Verified: 'एक आपातकालीन ऑपरेटर ने आपके विवरण की जांच और प्राथमिकता की पुष्टि की है।',
      Assigned: 'आपके स्थान के लिए एक समर्पित बचाव दल नियुक्त कर दिया गया है।',
      'Rescue In Progress': 'नियुक्त बचाव दल आपको सुरक्षित निकालने के लिए सक्रिय रूप से आ रहा है।',
      Rescued: 'इस अनुरोध में शामिल सभी लोगों को सुरक्षित निकाल लिया गया है।',
      Cancelled: 'इस अनुरोध को रद्द और बंद के रूप में चिह्नित किया गया है।',
    },
    teamCategories: {
      'Boat Rescue': 'नाव बचाव दल',
      Medical: 'चिकित्सा दल',
      'Ground Support': 'ग्राउंड सपोर्ट दल',
      'Helicopter Support': 'हेलीकॉप्टर सहायता दल',
    },
    teamAvailability: {
      Available: 'उपलब्ध',
      Deployed: 'तैनात',
      Standby: 'स्टैंडबाय',
      Maintenance: 'रखरखाव',
    },
    home: {
      heroTitle: 'आपकी भाषा में तेज़ और सरल बाढ़ बचाव समन्वय',
      heroSubtitle:
        'अंग्रेज़ी, हिन्दी या कन्नड़ में फॉर्म या आवाज़ से सेकंडों में बाढ़ आपातकाल की सूचना दें। आसानी से अपना स्थान साझा करें और सुरक्षित निकासी तक हर अपडेट देखें।',
      ctaEmergency: 'आपातकालीन मदद मांगें',
      ctaVoice: 'AI सहायक से बात करें',
      ctaTrack: 'मेरा अनुरोध ट्रैक करें',
      howItWorksTitle: 'ReliefMesh AI कैसे काम करता है',
      howItWorksSteps: [
        {
          title: '1. फॉर्म या आवाज़ से रिपोर्ट करें',
          desc: 'अंग्रेज़ी, हिन्दी या कन्नड़ में सरल शब्दों में अपनी स्थिति बताएं। बुजुर्ग और घायल नागरिक सीधे AI सहायक से बोल सकते हैं।',
        },
        {
          title: '2. सुरक्षित रूप से स्थान पिन करें',
          desc: 'एक टैप में वर्तमान स्थान साझा करें या अक्षांश-देशांतर टाइप किए बिना मानचित्र पर पिन समायोजित करें।',
        },
        {
          title: '3. AI मूल्यांकन और टीम डिस्पैच',
          desc: 'ऑपरेटर गंभीरता और चिकित्सा ज़रूरतों की समीक्षा करते हैं और नाव, चिकित्सा, ग्राउंड या हेलीकॉप्टर दल भेजते हैं।',
        },
        {
          title: '4. बहुभाषी स्थिति अपडेट',
          desc: 'अपनी Request ID से हर चरण ट्रैक करें और बचाव दल के साथ अनुवादित वॉयस नोट्स का आदान-प्रदान करें।',
        },
      ],
      featuresTitle: 'प्लेटफ़ॉर्म की मुख्य क्षमताएं',
      features: [
        {
          title: 'सरल नागरिक SOS पोर्टल',
          desc: 'बड़े स्पष्ट बटन, आसान प्रश्न और तुरंत ट्रैकिंग के लिए अद्वितीय Request ID।',
        },
        {
          title: 'वॉयस-फर्स्ट AI सहायक',
          desc: 'बोले गए बाढ़ आपातकाल को समझता है, चोट, बच्चों व बुजुर्गों के बारे में पूछता है और सारांश तैयार करता है।',
        },
        {
          title: 'ऑपरेटर कमांड और बचाव मानचित्र',
          desc: 'गंभीरता फ़िल्टर, AI सारांश और इंटरैक्टिव सेक्टर मानचित्र के साथ एकीकृत बचाव कतार।',
        },
        {
          title: 'बहुभाषी वॉयस नोट अनुवाद',
          desc: 'नागरिक की मूल कन्नड़ या हिन्दी बात को सुरक्षित रखते हुए ऑपरेटर के लिए स्पष्ट अनुवाद दिखाता है।',
        },
      ],
      instructionsTitle: 'नागरिकों के लिए आपातकालीन रिपोर्टिंग निर्देश',
      instructions: [
        'रिपोर्ट करने से पहले बिजली के बोर्ड से दूर सबसे ऊपरी सुरक्षित मंजिल या सूखी छत पर जाएं।',
        'बचाव की आवश्यकता वाले लोगों की कुल संख्या बताएं, और यदि कोई घायल, बुजुर्ग या बच्चा हो तो जरूर लिखें।',
        'यदि सुरक्षित हो तो ब्राउज़र लोकेशन अनुमति दें, या मानचित्र पूर्वावलोकन पर टैप करके अपना क्षेत्र चुनें।',
        'बाद में स्थिति देखने के लिए अपनी अद्वितीय Request ID (जैसे RM-2026-1041) संभाल कर रखें।',
      ],
      operationsPreviewTitle: 'अधिकृत बचाव ऑपरेटर समन्वय',
      operationsPreviewDesc:
        'सत्यापित बचाव ऑपरेटर सुरक्षित लॉगिन के बाद SOS अनुरोधों की समीक्षा करते हैं, नाव, चिकित्सा, ग्राउंड या हेलीकॉप्टर दल भेजते हैं और बहुभाषी सहायता का समन्वय करते हैं।',
      openCommandDemo: 'बचाव ऑपरेटर लॉगिन',
      recentSavedTitle: 'इस डिवाइस पर सहेजे गए SOS अनुरोध',
      recentSavedSubtitle: 'आपके भेजे गए SOS अनुरोध यहाँ स्वचालित रूप से याद रखे जाते हैं — खाते की आवश्यकता नहीं है।',
    },
    sos: {
      title: 'आपातकालीन SOS फॉर्म (बिना लॉगिन)',
      subtitle:
        'तुरंत जमा करें — बचाव दल के लिए केवल आपका संपर्क फ़ोन नंबर और स्थान आवश्यक है।',
      citizenName: 'आपका नाम (वैकल्पिक)',
      citizenNamePlaceholder: 'उदा., लक्ष्मी देवी (वैकल्पिक)',
      phone: 'संपर्क फ़ोन नंबर',
      phonePlaceholder: 'उदा., +91 98450 11204',
      peopleCount: 'बचाव के लिए लोगों की संख्या',
      description: 'आपातकाल का विवरण (वैकल्पिक)',
      descriptionPlaceholder:
        'उदाहरण: निचली मंजिल में पानी भर गया है। हम चार लोग दूसरी मंजिल पर फंसे हैं और नाव से मदद चाहिए।',
      medicalInfo: 'चिकित्सा आपातकाल या चोटें (वैकल्पिक)',
      medicalInfoPlaceholder: 'उदाहरण: माँ के पैर में चोट लगी है और वह चल नहीं सकतीं, या किसी को इंसुलिन चाहिए।',
      hasChildren: 'बच्चों को सहायता की आवश्यकता है',
      hasElderly: 'बुजुर्गों (60+) को सहायता की आवश्यकता है',
      hasDisabled: 'दिव्यांगजनों को सहायता की आवश्यकता है',
      preferredLanguage: 'पसंदीदा भाषा',
      urgencyLabel: 'स्थिति की गंभीरता',
      locationTitle: 'अपना स्थान साझा करें या चुनें',
      shareLocationBtn: 'मेरा स्थान पता करें',
      locationRequesting: 'आपका वर्तमान स्थान खोजा जा रहा है...',
      locationGranted: 'स्थान अनुमति प्राप्त हुई (डिवाइस GPS दर्ज)',
      locationNotGranted:
        'अभी कोई स्थान नहीं चुना गया — "मेरा स्थान पता करें" दबाएं, पता खोजें, मानचित्र पर पिन लगाएं, या नीचे अपना गाँव/क्षेत्र लिखें।',
      locationDenied:
        'स्थान अनुमति अस्वीकृत या ब्लॉक की गई है। हम बार-बार पॉपअप नहीं दिखाएंगे — ब्राउज़र सेटिंग से अनुमति दें या नीचे मैन्युअल स्थान चुनें।',
      locationDeniedInstructions:
        'GPS सक्षम करने के लिए: ब्राउज़र एड्रेस बार के पास लॉक/सेटिंग आइकन खोलें -> Location को "Allow" पर सेट करें -> फिर "अनुमति पुनः जांचें" दबाएं।',
      locationInsecureContext:
        'स्वचालित GPS के लिए सुरक्षित HTTPS कनेक्शन आवश्यक है। कृपया HTTPS पर खोलें या नीचे मैन्युअल रूप से स्थान चुनें।',
      locationCheckPermissionBtn: 'अनुमति पुनः जांचें',
      locationRetryBtn: 'GPS पुनः प्रयास करें',
      locationUnavailable:
        'इस डिवाइस पर लोकेशन सेवाएं बंद या अनुपलब्ध हैं। मानचित्र पर स्थान चुनें या मैन्युअल रूप से गाँव/पता दर्ज करें।',
      locationUnsupported:
        'आपका ब्राउज़र स्वचालित जियोलोकेशन का समर्थन नहीं करता। मानचित्र पर स्थान चुनें या मैन्युअल रूप से पता लिखें।',
      locationTimeout:
        'स्थान खोजने का समय समाप्त हो गया। कृपया पुनः प्रयास करें, मानचित्र पर पिन लगाएं, या नीचे पता लिखें।',
      locationOffline:
        'इंटरनेट कनेक्शन उपलब्ध नहीं है। ऑनलाइन मानचित्र लोड नहीं हो सकता — डिवाइस GPS फिर भी आज़माया जाएगा, या ऑफ़लाइन सेक्टर मानचित्र पर पिन लगाकर नीचे पता लिखें।',
      locationOfflineGpsCaptured:
        'ऑफ़लाइन मोड: डिवाइस GPS निर्देशांक प्राप्त हो गए हैं! स्वचालित पता खोज ऑफ़लाइन उपलब्ध नहीं है — कृपया नीचे अपना गाँव/क्षेत्र लिखें और पुष्टि करें।',
      locationOfflineMapHint:
        'अपना क्षेत्र चुनने के लिए ऑफ़लाइन सेक्टर मानचित्र पर लाल SOS पिन क्लिक या ड्रैग करें',
      locationClickMapPrompt: 'ड्रैग करने योग्य बचाव पिन लगाने के लिए मानचित्र पर कहीं भी क्लिक करें',
      locationMapsKeyError:
        'Google Maps लोड नहीं हो सका। "मेरा स्थान पता करें" का उपयोग करें, सेक्टर पिन ड्रैग करें, या नीचे पता लिखें।',
      locationReverseGeocodeError:
        'निर्देशांक से स्वतः पता प्राप्त नहीं हो सका। निर्देशांक सहेजे गए हैं — कृपया नीचे अपना गाँव, क्षेत्र या लैंडमार्क लिखें।',
      locationReverseGeocoding: 'पता खोजा जा रहा है...',
      locationPinHint:
        '"मेरा स्थान पता करें" दबाएं, पता खोजें, लाल मार्कर क्लिक/ड्रैग करें, या नीचे अपना गाँव/लैंडमार्क लिखें।',
      locationAreaLabel: 'गाँव, कस्बा, क्षेत्र या लैंडमार्क',
      locationAddressPlaceholder: 'अपना गाँव, कस्बा, सड़क या निकटतम बाढ़ पहचान चिह्न लिखें...',
      locationSearchPlaceholder: 'सड़क, गाँव, क्षेत्र या स्थान खोजें...',
      locationSearchBtn: 'खोजें',
      locationDetectedCoords: 'निर्देशांक',
      locationDetectedAddress: 'पहचाना गया पता',
      locationManualFallbackHint:
        'GPS या ऑनलाइन मानचित्र उपलब्ध न होने पर ऊपर अपना गाँव/क्षेत्र लिखें और सेक्टर मानचित्र पर पिन लगाएं।',
      locationConfirmBtn: 'चयनित स्थान की पुष्टि करें',
      locationConfirmedBadge: 'SOS के लिए स्थान की पुष्टि हो गई',
      locationChangeBtn: 'स्थान बदलें',
      submitSosBtn: 'SOS अनुरोध जमा करें',
      submitting: 'अनुरोध भेजा जा रहा है...',
      successTitle: 'SOS अनुरोध सहेजा गया',
      successSubtitle: 'इस Request ID को सुरक्षित रखें। आपका स्थान और आपातकालीन विवरण ट्रैकिंग के लिए सहेज लिया गया है।',
      yourRequestId: 'आपकी अद्वितीय SOS Request ID',
      savedOnDeviceNote:
        'यह Request ID इस डिवाइस पर सहेज ली गई है। पेज बंद होने पर भी आप "अनुरोध ट्रैक करें" पर जाकर इसे देख सकते हैं।',
      trackNowBtn: 'मेरा अनुरोध ट्रैक करें',
      submitAnotherBtn: 'एक और SOS भेजें',
      errors: {
        nameRequired: 'कृपया मान्य नाम दर्ज करें।',
        phoneInvalid: 'कृपया संपर्क के लिए कम से कम 7 अंकों का मान्य फ़ोन नंबर दर्ज करें।',
        peopleInvalid: 'कृपया कम से कम 1 व्यक्ति की संख्या दर्ज करें।',
        descriptionRequired: 'कृपया स्थिति का संक्षिप्त विवरण दें।',
        locationRequired: 'मान्य स्थान आवश्यक है। GPS उपयोग करें, मानचित्र पर पिन चुनें, या पता दर्ज करें।',
      },
    },
    voiceAssistant: {
      title: 'AI वॉयस आपातकालीन सहायक',
      subtitle:
        'अंग्रेज़ी, हिन्दी या कन्नड़ में स्वाभाविक रूप से बोलें—या नीचे टाइप करें। सहायक मुख्य विवरण एकत्र करके आपका SOS तैयार करता है।',
      micReady: 'माइक्रोफ़ोन तैयार है। बोलने के लिए "सुनना शुरू करें" दबाएं।',
      micListening: 'सुन रहा है... कृपया अपने माइक्रोफ़ोन में स्पष्ट बोलें।',
      micUnsupported:
        'इस ब्राउज़र में लाइव स्पीच रिकग्निशन समर्थित नहीं है। कृपया AI सहायक से बात करने के लिए नीचे टेक्स्ट बॉक्स का उपयोग करें।',
      startListening: 'सुनना शुरू करें',
      stopListening: 'सुनना बंद करें',
      speakResponseToggle: 'AI उत्तर आवाज़ में सुनें',
      playLatestVoice: 'अंतिम उत्तर सुनें',
      liveTranscriptLabel: 'लाइव बोली गई पंक्तियाँ',
      liveTranscriptEmpty: 'बोलने पर आपके शब्द यहाँ दिखाई देंगे...',
      aiResponseLabel: 'नवीनतम सहायक मार्गदर्शन',
      conversationHistory: 'बातचीत का इतिहास',
      textInputPlaceholder: 'यहाँ अपना आपातकालीन संदेश लिखें (या ऊपर माइक उपयोग करें)...',
      sendMessageBtn: 'भेजें',
      samplePromptLabel: 'नागरिक संदेश का उदाहरण:',
      samplePromptText:
        'Hello, I need emergency help. Flood water has entered my house. Four people are trapped upstairs. My mother is injured and cannot walk.',
      trySampleBtn: 'उदाहरण संदेश आज़माएं',
      triageSummaryTitle: 'एकत्रित SOS सारांश',
      confirmSubmitSos: 'पुष्टि करें और SOS जमा करें',
      confirmNameLabel: 'नागरिक का नाम',
      confirmPhoneLabel: 'संपर्क फ़ोन',
      confirmLocationBtn: 'मेरा स्थान साझा करें',
      locationSharedTag: 'स्थान साझा किया गया',
      greetingMessage:
        'नमस्ते, मैं ReliefMesh आपातकालीन सहायक हूँ। कृपया बताएं कि क्या हुआ है, कितने लोगों को मदद चाहिए और क्या कोई घायल है?',
      speechErrorPrefix: 'माइक्रोफ़ोन सूचना:',
      aiErrorNotice: 'AI त्रुटि:',
      submittedBanner: 'SOS की पुष्टि हो गई। Request ID:',
      editableTranscriptLabel: 'बोला गया पाठ (जरूरत हो तो भेजने से पहले सुधारें)',
      editableTranscriptHint: 'सहायक को भेजने से पहले किसी भी गलत शब्द को यहाँ संपादित करें।',
      sendTranscriptBtn: 'AI सहायक को भेजें',
      readBackSummaryBtn: 'एकत्रित जानकारी पढ़कर सुनें',
      readingBackLabel: 'सारांश पढ़कर सुनाया जा रहा है...',
      textFallbackToggle: 'टेक्स्ट SOS फॉर्म उपयोग करें',
      voiceModeTab: 'वॉयस असिस्टेंट',
      confirmPromptTitle: 'SOS भेजने से पहले समीक्षा और पुष्टि करें',
      confirmPromptCheckbox: 'मैं पुष्टि करता/करती हूँ कि ये आपातकालीन विवरण सही हैं और मदद के लिए भेजे जाएं।',
      manualAddressLabel: 'क्षेत्र / लैंडमार्क (यदि GPS उपलब्ध न हो)',
      manualAddressPlaceholder: 'सड़क, मकान या बाढ़ का निकटतम स्थान लिखें...',
      hasDisabledLabel: 'दिव्यांगजन मौजूद',
    },
    track: {
      title: 'मेरा SOS अनुरोध ट्रैक करें',
      subtitle: 'अपनी Request ID और फ़ोन नंबर से स्थिति जांचें, या इस डिवाइस पर सहेजे गए SOS अनुरोध देखें।',
      inputPlaceholder: 'SOS ID दर्ज करें (जैसे RM-2026-7K9M4P2X)',
      searchBtn: 'सत्यापित करें और ट्रैक करें',
      sampleIdsLabel: 'दर्ज Request ID:',
      emptyDatabaseMessage: 'कोई SOS अनुरोध नहीं मिला। स्थिति ट्रैक करने के लिए एक SOS अनुरोध सबमिट करें।',
      notFoundTitle: 'कोई मेल खाने वाला अनुरोध नहीं मिला',
      notFoundBody: 'इस ID और फ़ोन विवरण से कोई सक्रिय SOS अनुरोध नहीं मिला। कृपया जांच कर पुनः प्रयास करें।',
      requestIdLabel: 'Request ID',
      currentStatusLabel: 'वर्तमान स्थिति',
      assignedTeamLabel: 'नियुक्त बचाव दल',
      unassignedTeam: 'अभी कोई टीम नियुक्त नहीं — डिस्पैच की प्रतीक्षा',
      timelineTitle: 'बचाव प्रगति समयरेखा',
      latestUpdateLabel: 'नवीनतम अपडेट',
      peopleAffectedLabel: 'प्रभावित लोग',
      locationLabel: 'दर्ज स्थान',
      signedInCitizenLabel: 'अनाम डिवाइस सत्र',
      switchCitizenLabel: 'लॉगिन आवश्यक नहीं',
      myRequestsTitle: 'इस डिवाइस पर सहेजे गए SOS अनुरोध',
      myRequestsSubtitle: 'ब्राउज़र में स्वतः सहेजे गए ताकि टैब बंद होने पर भी आपकी Request ID सुरक्षित रहे।',
      selectAllLabel: 'सभी चुनें',
      selectedCountLabel: 'चयनित',
      deleteSelectedBtn: 'चयनित हटाएं',
      deleteSingleBtn: 'हटाएं',
      confirmDeleteTitle: 'SOS हटाने की पुष्टि करें',
      confirmDeleteBody: 'क्या आप वाकई निम्नलिखित SOS अनुरोध हटाना चाहते हैं?',
      confirmDeleteHint: 'केवल चुने गए अनुरोध आपकी सक्रिय सूची से हटाए जाएंगे। आप इन्हें बाद में "हाल ही में हटाए गए" से पुनर्स्थापित कर सकते हैं।',
      confirmDeleteBtn: 'हटाने की पुष्टि करें',
      deletingLabel: 'हटाया जा रहा है...',
      deletedSectionBtn: 'हाल ही में हटाए गए',
      deletedSectionTitle: 'हाल ही में हटाए गए अनुरोध (पुनर्स्थापना योग्य)',
      deletedEmpty: 'इस डिवाइस पर कोई हटाया गया अनुरोध नहीं मिला।',
      deletedAtLabel: 'हटाने का समय',
      restoreBtn: 'पुनर्स्थापित करें',
      restoreAllBtn: 'सभी पुनर्स्थापित करें',
      otherOwnerReadonly: 'Request ID + फ़ोन नंबर द्वारा सत्यापित (केवल देखने योग्य)',
      inspectBtn: 'ट्रैक करें',
      phoneVerifyLabel: 'फ़ोन नंबर (या अंतिम 4 अंक)',
      phoneVerifyPlaceholder: 'SOS फ़ोन के अंतिम 4+ अंक',
      phoneVerifyHint: 'गोपनीयता के लिए, SOS में दर्ज फ़ोन नंबर लिखें (जब तक वह इस ब्राउज़र में सहेजा न हो)।',
      verificationError: 'फ़ोन नंबर के अंक इस SOS अनुरोध से मेल नहीं खाते। कृपया जांचें।',
      deviceSavedBadge: 'इस डिवाइस पर सहेजा गया',
    },
    command: {
      title: 'बचाव ऑपरेटर कमांड सेंटर',
      subtitle: 'आने वाले SOS अनुरोधों की निगरानी करें, AI सारांश देखें, बचाव दल भेजें और स्थिति अपडेट करें।',
      kpiTotal: 'कुल SOS अनुरोध',
      kpiCritical: 'अति गंभीर मामले',
      kpiHigh: 'उच्च प्राथमिकता',
      kpiPending: 'लंबित बचाव',
      kpiActive: 'सक्रिय अभियान',
      kpiCompleted: 'पूर्ण बचाव',
      searchPlaceholder: 'ID, नागरिक का नाम, स्थान या चिकित्सा नोट से खोजें...',
      filterUrgency: 'सभी गंभीरता स्तर',
      filterStatus: 'सभी स्थितियाँ',
      sortBy: 'क्रमबद्ध करें',
      sortNewest: 'नवीनतम पहले',
      sortUrgency: 'उच्चतम गंभीरता',
      sortPeople: 'अधिकतम प्रभावित लोग',
      tableHeaders: {
        id: 'Request ID',
        citizen: 'नागरिक',
        people: 'लोग',
        description: 'आपातकालीन विवरण',
        urgency: 'गंभीरता',
        medical: 'चिकित्सा आवश्यकता',
        location: 'स्थान',
        time: 'समय',
        status: 'स्थिति',
        actions: 'कार्रवाई',
      },
      incidentDetailsTitle: 'घटना कमांड विवरण',
      aiSummaryTitle: 'AI आपातकालीन सारांश',
      generateAiSummary: 'AI सारांश तैयार करें',
      generatingAiSummary: 'Gemini से विश्लेषण हो रहा है...',
      assignTeamTitle: 'बचाव दल नियुक्त करें',
      selectTeam: 'बचाव दल चुनें...',
      assignTeamBtn: 'टीम नियुक्त करें',
      updateStatusTitle: 'बचाव स्थिति अपडेट करें',
      updateStatusBtn: 'स्थिति अपडेट करें',
      statusNotePlaceholder: 'नागरिक टाइमलाइन के लिए वैकल्पिक अपडेट नोट...',
      deleteSelectedDemoBtn: 'चयनित डेमो SOS हटाएं',
      confirmDeleteDemoTitle: 'चयनित टेस्ट/डेमो SOS रिकॉर्ड हटाएं',
      confirmDeleteDemoBody: 'केवल चुने गए टेस्ट/डेमो SOS रिकॉर्ड ही हटाए जाएंगे। वास्तविक नागरिक SOS अनुरोध सुरक्षित रहेंगे।',
      confirmDeleteDemoHint: 'चयनित टेस्ट/डेमो SOS ID:',
      addOperatorBtn: 'नया ऑपरेटर जोड़ें',
      citizenVoiceNotesTitle: 'संबंधित नागरिक वॉयस नोट्स व अनुवाद',
      noVoiceNotesForIncident: 'इस SOS अनुरोध से अभी कोई वॉयस नोट नहीं जुड़ा है।',
      openMapBtn: 'बचाव मानचित्र खोलें',
      manageTeamsBtn: 'बचाव दल प्रबंधित करें',
      selectedDemoLabel: 'डेमो चयनित',
    },
    map: {
      title: 'परिचालन बाढ़ बचाव मानचित्र',
      subtitle: 'नमूना प्रदर्शन घटनाओं, नागरिक डिवाइस स्थान (अनुमति पर) और टीम स्टैजिंग ज़ोन का इंटरैक्टिव सेक्टर मानचित्र।',
      prototypeNotice:
        'परिचालन बचाव मानचित्र: उपयोगकर्ता द्वारा भेजे गए SOS मार्कर उनके सहेजे गए सटीक निर्देशांकों पर दिखते हैं। "नमूना डेमो मार्कर" वाले रिकॉर्ड प्रशिक्षण उदाहरण हैं।',
      legendTitle: 'गंभीरता संकेत',
      shareDeviceLocation: 'मेरा डिवाइस स्थान साझा करें',
      deviceLocationActive: 'डिवाइस स्थान सक्रिय',
      deviceLocationInactive: 'डिवाइस स्थान साझा नहीं',
      searchPlaceholder: 'सेक्टर, ID या नागरिक खोजें...',
      filterAllUrgency: 'सभी प्राथमिकताएं',
      incidentPanelTitle: 'चयनित घटना विवरण',
      selectMarkerHint: 'विवरण, गंभीरता और नियुक्त दल देखने के लिए मानचित्र पर किसी मार्कर को चुनें।',
      teamsPanelTitle: 'तैनात व तैयार टीमें',
      sampleMarkerTag: 'नमूना डेमो मार्कर',
      deviceMarkerTag: 'आपका साझा स्थान',
      inspectInCommand: 'कमांड सेंटर में खोलें',
    },
    teams: {
      title: 'बचाव दल प्रबंधन',
      subtitle: 'बाढ़ क्षेत्रों में नाव बचाव, चिकित्सा, ग्राउंड सपोर्ट और हेलीकॉप्टर सहायता दलों का समन्वय करें।',
      filterCategory: 'सभी श्रेणियां',
      filterAvailability: 'सभी उपलब्धता',
      teamId: 'टीम ID',
      category: 'श्रेणी',
      availability: 'उपलब्धता',
      currentAssignment: 'वर्तमान कार्य',
      operationalStatus: 'परिचालन स्थिति',
      baseZone: 'बेस ज़ोन',
      personnel: 'सदस्य',
      noneAssigned: 'कोई कार्य नहीं',
      assignToIncident: 'घटना सौंपें',
      selectIncident: 'SOS घटना चुनें...',
      updateAvailability: 'उपलब्धता',
      confirmAssign: 'नियुक्ति की पुष्टि करें',
      addTeamTitle: 'नया बचाव दल जोड़ें',
      teamNamePlaceholder: 'टीम का नाम (जैसे वेस्ट बेसिन बोट यूनिट 03)',
      baseZonePlaceholder: 'बेस ज़ोन (जैसे सेक्टर 2 · नॉर्थ वियर)',
      addTeamBtn: 'बचाव दल जोड़ें',
    },
    voiceNotes: {
      title: 'बहुभाषी वॉयस नोट्स और अनुवाद',
      subtitle: 'नागरिकों और बचाव दल के बीच भाषा बाधा दूर करें। मूल ट्रांसक्रिप्ट हमेशा अनुवाद के साथ सुरक्षित रहती है।',
      composerTitle: 'वॉयस नोट रिकॉर्ड या टाइप करें',
      linkedRequest: 'संबंधित SOS अनुरोध',
      senderRoleLabel: 'वक्ता भूमिका',
      citizenSpeaker: 'नागरिक',
      operatorSpeaker: 'बचाव ऑपरेटर',
      originalLanguageLabel: 'मूल भाषा',
      targetLanguageLabel: 'बचाव दल की पसंदीदा भाषा',
      recordVoiceBtn: 'वॉयस नोट रिकॉर्ड करें',
      stopRecordingBtn: 'रिकॉर्डिंग रोकें',
      recordingInProgress: 'ऑडियो रिकॉर्ड हो रहा है...',
      transcribeAudioBtn: 'AI से ऑडियो लिखें',
      transcribing: 'ऑडियो ट्रांसक्राइब हो रहा है...',
      transcriptLabel: 'मूल संदेश ट्रांसक्रिप्ट',
      transcriptPlaceholder: 'ऊपर ऑडियो रिकॉर्ड करें या मूल भाषा में संदेश लिखें...',
      sendNoteBtn: 'संदेश भेजें व अनुवाद करें',
      translateBtn: 'चयनित भाषा में अनुवाद करें',
      translating: 'अनुवाद हो रहा है...',
      originalMessageHeader: 'मूल संदेश (सुरक्षित)',
      translatedMessageHeader: 'अनुवादित ट्रांसक्रिप्ट',
      playOriginalAudio: 'मूल ऑडियो सुनें',
      playTranslatedAudio: 'अनुवादित आवाज़ सुनें',
      generatingTts: 'ऑडियो बन रहा है...',
      noAudioNotice: 'कोई रिकॉर्डेड क्लिप संलग्न नहीं; स्पीच सिंथेसिस / AI ऑडियो उपयोग किया जा रहा है।',
      micPermissionError: 'इस ब्राउज़र में माइक्रोफ़ोन की अनुमति अस्वीकृत या अनुपलब्ध है।',
    },
    auth: {
      fullNameLabel: 'पूरा नाम',
      emailLabel: 'ईमेल पता',
      phoneLabel: 'मोबाइल नंबर',
      identifierOperatorLabel: 'ऑपरेटर ईमेल या यूज़रनेम',
      usernameLabel: 'ऑपरेटर यूज़रनेम',
      passwordLabel: 'पासवर्ड',
      signInBtn: 'लॉग इन करें',
      operatorOnlyNote: 'नागरिकों को खाते या लॉगिन की आवश्यकता नहीं है। केवल अधिकृत बचाव ऑपरेटर यहाँ लॉग इन करें।',
      operatorLoginTitle: 'बचाव ऑपरेटर लॉगिन',
      operatorLoginSubtitle: 'केवल अधिकृत कर्मियों के लिए। कमांड सेंटर खोलने हेतु अपने ऑपरेटर ईमेल या यूज़रनेम और पासवर्ड से लॉग इन करें।',
      operatorSignInBtn: 'कमांड सेंटर में लॉग इन करें',
      operatorSetupTitle: 'प्रारंभिक बचाव ऑपरेटर सेटअप',
      operatorSetupSubtitle: 'अभी तक कोई बचाव ऑपरेटर खाता मौजूद नहीं है। पहला अधिकृत ऑपरेटर खाता बनाएं। इसके बाद यह सेटअप स्वतः लॉक हो जाएगा।',
      operatorSetupBtn: 'प्रथम ऑपरेटर बनाएं और आगे बढ़ें',
      addOperatorTitle: 'नया बचाव ऑपरेटर खाता बनाएं',
      addOperatorSubtitle: 'किसी अन्य अधिकृत बचाव ऑपरेटर के लिए क्रेडेंशियल बनाएं। पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
      createOperatorBtn: 'ऑपरेटर खाता बनाएं',
      goToOperatorLogin: 'क्या आप बचाव ऑपरेटर हैं? ऑपरेटर लॉगिन पर जाएं',
      backToCitizenHome: 'आपातकालीन मदद चाहिए? नागरिक होम पर वापस जाएं (बिना लॉगिन)',
    },
    notifications: {
      sosSubmitted: 'SOS अनुरोध सफलतापूर्वक दर्ज किया गया।',
      statusUpdated: 'घटना की स्थिति अपडेट की गई।',
      teamAssigned: 'बचाव दल नियुक्त किया गया।',
      teamAvailabilityUpdated: 'टीम की उपलब्धता अपडेट की गई।',
      voiceNoteAdded: 'वॉयस नोट संचार लॉग में सहेजा गया।',
      translationReady: 'अनुवाद पूर्ण हुआ।',
      locationShared: 'डिवाइस स्थान प्राप्त हुआ।',
      requestsDeleted: 'चयनित SOS अनुरोध हटाए गए।',
      requestsRestored: 'SOS अनुरोध आपकी सक्रिय सूची में वापस बहाल कर दिया गया।',
      deleteUnauthorized: 'आप किसी अन्य नागरिक के SOS अनुरोध को नहीं हटा सकते।',
      signedIn: 'सफलतापूर्वक लॉग इन किया गया।',
      signedOut: 'सुरक्षित रूप से लॉग आउट किया गया।',
      operatorCreated: 'नया बचाव ऑपरेटर खाता बनाया गया।',
      demoSosDeleted: 'चयनित टेस्ट/डेमो SOS रिकॉर्ड हटाए गए।',
      teamAdded: 'नया बचाव दल पंजीकृत किया गया।',
    },
  },

  kn: {
    brandName: 'ReliefMesh AI',
    tagline: 'ಬುದ್ಧಿವಂತ ಪ್ರವಾಹ ತುರ್ತು ಪ್ರತಿಕ್ರಿಯೆ ಮತ್ತು ರಕ್ಷಣಾ ಸಮನ್ವಯ',
    prototypeBadge: 'ಸಂವಾದಾತ್ಮಕ ಪ್ರೋಟೋಟೈಪ್ · ನಿಜವಾದ ತುರ್ತು ಸೇವೆ ಕಳುಹಿಸುವುದಿಲ್ಲ',
    prototypeDisclaimerTitle: 'ಪ್ರೋಟೋಟೈಪ್ ಪ್ರದರ್ಶನ ಸೂಚನೆ',
    prototypeDisclaimerBody:
      'ReliefMesh AI ಒಂದು ಸಂವಾದಾತ್ಮಕ ಪ್ರವಾಹ ತುರ್ತು ಪ್ರತಿಕ್ರಿಯೆ ಪ್ರೋಟೋಟೈಪ್ ಆಗಿದೆ. ಇಲ್ಲಿ SOS ವಿನಂತಿ ಸಲ್ಲಿಸುವುದರಿಂದ ನಿಜವಾದ ತುರ್ತು ಸೇವೆಗಳು ಅಥವಾ ಸರ್ಕಾರಿ ರಕ್ಷಣಾ ತಂಡಗಳು ರವಾನೆಯಾಗುವುದಿಲ್ಲ. ತೋರಿಸಲಾದ ಮಾದರಿ ದಾಖಲೆಗಳನ್ನು ಪ್ರದರ್ಶನ ಡೇಟಾ ಎಂದು ಸ್ಪಷ್ಟವಾಗಿ ಗುರುತಿಸಲಾಗಿದೆ.',
    roles: {
      citizen: 'ನಾಗರಿಕ',
      operator: 'ರಕ್ಷಣಾ ಆಪರೇಟರ್',
    },
    guestRoleLabel: 'ನಾಗರಿಕ (ಲಾಗಿನ್ ಅಗತ್ಯವಿಲ್ಲ)',
    languageLabel: 'ಭಾಷೆ',
    nav: {
      home: 'ನಾಗರಿಕ ಮುಖಪುಟ',
      sos: 'SOS ಸಹಾಯ ಅರ್ಜಿ',
      voiceAssistant: 'AI ಧ್ವನಿ ಸಹಾಯಕ',
      track: 'ವಿನಂತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
      operatorLogin: 'ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಲಾಗಿನ್',
      logout: 'ಲಾಗ್ ಔಟ್',
      command: 'ಕಮಾಂಡ್ ಸೆಂಟರ್',
      map: 'ರಕ್ಷಣಾ ನಕ್ಷೆ',
      teams: 'ರಕ್ಷಣಾ ತಂಡಗಳು',
      voiceNotes: 'ಧ್ವನಿ ಟಿಪ್ಪಣಿ ಮತ್ತು ಅನುವಾದ',
      citizenGroup: 'ನಾಗರಿಕ ಸೇವೆಗಳು',
      operationsGroup: 'ರಕ್ಷಣಾ ಕಾರ್ಯಾಚರಣೆ',
    },
    common: {
      submit: 'ಸಲ್ಲಿಸಿ',
      cancel: 'ರದ್ದುಮಾಡಿ',
      save: 'ಉಳಿಸಿ',
      close: 'ಮುಚ್ಚಿ',
      search: 'ಹುಡುಕಿ',
      filter: 'ಫಿಲ್ಟರ್',
      all: 'ಎಲ್ಲಾ',
      reset: 'ಮರುಹೊಂದಿಸಿ',
      loading: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
      yes: 'ಹೌದು',
      no: 'ಇಲ್ಲ',
      demoRecordTag: 'ಮಾದರಿ ಡೆಮೋ ದಾಖಲೆ',
      userRecordTag: 'ನಾಗರಿಕ SOS ವಿನಂತಿ',
      viewDetails: 'ವಿವರ ನೋಡಿ',
      backToHome: 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ',
      copyId: 'ID ನಕಲಿಸಿ',
      copied: 'ನಕಲಿಸಲಾಗಿದೆ',
      people: 'ಜನರು',
      children: 'ಮಕ್ಕಳು ಇದ್ದಾರೆ',
      elderly: 'ಹಿರಿಯರು ಇದ್ದಾರೆ',
      disabled: 'ಅಂಗವಿಕಲರು ಇದ್ದಾರೆ',
      medical: 'ವೈದ್ಯಕೀಯ ಮಾಹಿತಿ',
      location: 'ಸ್ಥಳ',
      urgency: 'ತುರ್ತು ಮಟ್ಟ',
      status: 'ಸ್ಥಿತಿ',
      language: 'ಭಾಷೆ',
      actions: 'ಕ್ರಿಯೆಗಳು',
      noResults: 'ಯಾವುದೇ ಹೊಂದಾಣಿಕೆಯ ದಾಖಲೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
      requiredField: 'ಅಗತ್ಯವಿದೆ',
    },
    languages: {
      en: 'English (ಇಂಗ್ಲಿಷ್)',
      hi: 'हिन्दी (ಹಿಂದಿ)',
      kn: 'ಕನ್ನಡ',
    },
    urgency: {
      Critical: 'ಅತ್ಯಂತ ಗಂಭೀರ',
      High: 'ಹೆಚ್ಚಿನ ಆದ್ಯತೆ',
      Medium: 'ಮಧ್ಯಮ',
      Low: 'ಕಡಿಮೆ',
    },
    status: {
      Pending: 'ಬಾಕಿ ಇದೆ',
      Verified: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
      Assigned: 'ತಂಡ ನಿಯೋಜಿಸಲಾಗಿದೆ',
      'Rescue In Progress': 'ರಕ್ಷಣಾ ಕಾರ್ಯ ಪ್ರಗತಿಯಲ್ಲಿದೆ',
      Rescued: 'ಸುರಕ್ಷಿತವಾಗಿ ರಕ್ಷಿಸಲಾಗಿದೆ',
      Cancelled: 'ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
    },
    statusExplanations: {
      Pending: 'ನಿಮ್ಮ SOS ವಿನಂತಿಯನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ ಮತ್ತು ಆಪರೇಟರ್ ಪರಿಶೀಲನೆಗೆ ಕಾಯುತ್ತಿದೆ.',
      Verified: 'ತುರ್ತು ಆಪರೇಟರ್ ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಆದ್ಯತೆಯನ್ನು ದೃಢಪಡಿಸಿದ್ದಾರೆ.',
      Assigned: 'ನಿಮ್ಮ ಸ್ಥಳಕ್ಕೆ ವಿಶೇಷ ರಕ್ಷಣಾ ತಂಡವನ್ನು ನಿಯೋಜಿಸಲಾಗಿದೆ.',
      'Rescue In Progress': 'ನಿಯೋಜಿತ ರಕ್ಷಣಾ ತಂಡವು ನಿಮ್ಮನ್ನು ರಕ್ಷಿಸಲು ಸ್ಥಳದತ್ತ ಬರುತ್ತಿದೆ.',
      Rescued: 'ಈ ವಿನಂತಿಯಲ್ಲಿರುವ ಎಲ್ಲರನ್ನೂ ಸುರಕ್ಷಿತವಾಗಿ ಸ್ಥಳಾಂತರಿಸಲಾಗಿದೆ.',
      Cancelled: 'ಈ ವಿನಂತಿಯನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ.',
    },
    teamCategories: {
      'Boat Rescue': 'ದೋಣಿ ರಕ್ಷಣಾ ತಂಡಗಳು',
      Medical: 'ವೈದ್ಯಕೀಯ ತಂಡಗಳು',
      'Ground Support': 'ಭೂ ಬೆಂಬಲ ತಂಡಗಳು',
      'Helicopter Support': 'ಹೆಲಿಕಾಪ್ಟರ್ ಸಹಾಯ ತಂಡಗಳು',
    },
    teamAvailability: {
      Available: 'ಲಭ್ಯವಿದೆ',
      Deployed: 'ನಿಯೋಜಿಸಲಾಗಿದೆ',
      Standby: 'ಸಿದ್ಧವಾಗಿದೆ',
      Maintenance: 'ನಿರ್ವಹಣೆ',
    },
    home: {
      heroTitle: 'ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ವೇಗದ ಮತ್ತು ಸರಳ ಪ್ರವಾಹ ರಕ್ಷಣಾ ಸಮನ್ವಯ',
      heroSubtitle:
        'ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ ಅರ್ಜಿ ಅಥವಾ ಧ್ವನಿಯ ಮೂಲಕ ಕ್ಷಣಗಳಲ್ಲಿ ಪ್ರವಾಹ ತುರ್ತು ವರದಿ ಮಾಡಿ. ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಸುಲಭವಾಗಿ ಹಂಚಿಕೊಳ್ಳಿ ಮತ್ತು ಸುರಕ್ಷಿತ ರಕ್ಷಣೆಯವರೆಗೆ ಪ್ರತಿ ಹಂತವನ್ನು ಗಮನಿಸಿ.',
      ctaEmergency: 'ತುರ್ತು ಸಹಾಯ ಕೇಳಿ',
      ctaVoice: 'AI ಸಹಾಯಕರೊಂದಿಗೆ ಮಾತನಾಡಿ',
      ctaTrack: 'ನನ್ನ ವಿನಂತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
      howItWorksTitle: 'ReliefMesh AI ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ',
      howItWorksSteps: [
        {
          title: '1. ಅರ್ಜಿ ಅಥವಾ ಧ್ವನಿಯ ಮೂಲಕ ವರದಿ ಮಾಡಿ',
          desc: 'ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ ಸರಳವಾಗಿ ಪರಿಸ್ಥಿತಿ ತಿಳಿಸಿ. ಹಿರಿಯರು ಮತ್ತು ಗಾಯಾಳುಗಳು ನೇರವಾಗಿ AI ಸಹಾಯಕರಿಗೆ ಮಾತನಾಡಬಹುದು.',
        },
        {
          title: '2. ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಗುರುತಿಸಿ',
          desc: 'ಒಂದೇ ಟ್ಯಾಪ್ ಮೂಲಕ ಸ್ಥಳ ಹಂಚಿಕೊಳ್ಳಿ ಅಥವಾ ಅಕ್ಷಾಂಶ-ರೇಖಾಂಶ ಟೈಪ್ ಮಾಡದೆ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಹೊಂದಿಸಿ.',
        },
        {
          title: '3. AI ಪರಿಶೀಲನೆ ಮತ್ತು ತಂಡ ನಿಯೋಜನೆ',
          desc: 'ಆಪರೇಟರ್‌ಗಳು ಗಂಭೀರತೆ ಮತ್ತು ವೈದ್ಯಕೀಯ ಅಗತ್ಯಗಳನ್ನು ನೋಡಿ ದೋಣಿ, ವೈದ್ಯಕೀಯ, ಭೂ ಅಥವಾ ಹೆಲಿಕಾಪ್ಟರ್ ತಂಡಗಳನ್ನು ಕಳುಹಿಸುತ್ತಾರೆ.',
        },
        {
          title: '4. ಬಹುಭಾಷಾ ನೇರ ಮಾಹಿತಿ',
          desc: 'ನಿಮ್ಮ Request ID ಮೂಲಕ ಪ್ರತಿ ಹಂತವನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ ಮತ್ತು ರಕ್ಷಣಾ ತಂಡದೊಂದಿಗೆ ಅನುವಾದಿತ ಧ್ವನಿ ಸಂದೇಶ ಹಂಚಿಕೊಳ್ಳಿ.',
        },
      ],
      featuresTitle: 'ವೇದಿಕೆಯ ಪ್ರಮುಖ ಸೌಲಭ್ಯಗಳು',
      features: [
        {
          title: 'ಸುಲಭ ನಾಗರಿಕ SOS ಪೋರ್ಟಲ್',
          desc: 'ದೊಡ್ಡ ಸ್ಪಷ್ಟ ಬಟನ್‌ಗಳು, ಸರಳ ಪ್ರಶ್ನೆಗಳು ಮತ್ತು ತಕ್ಷಣದ ಟ್ರ್ಯಾಕಿಂಗ್‌ಗಾಗಿ ವಿಶಿಷ್ಟ Request ID.',
        },
        {
          title: 'ಧ್ವನಿ-ಆಧಾರಿತ AI ಸಹಾಯಕ',
          desc: 'ಮಾತನಾಡಿದ ತುರ್ತು ಸಂದೇಶವನ್ನು ಅರ್ಥಮಾಡಿಕೊಂಡು ಗಾಯಗಳು, ಮಕ್ಕಳು ಮತ್ತು ಹಿರಿಯರ ಬಗ್ಗೆ ಕೇಳಿ ಸಾರಾಂಶ ತಯಾರಿಸುತ್ತದೆ.',
        },
        {
          title: 'ಆಪರೇಟರ್ ಕಮಾಂಡ್ ಮತ್ತು ರಕ್ಷಣಾ ನಕ್ಷೆ',
          desc: 'ಆದ್ಯತೆ ಫಿಲ್ಟರ್, AI ಸಾರಾಂಶ ಮತ್ತು ಸಂವಾದಾತ್ಮಕ ವಲಯ ನಕ್ಷೆಯೊಂದಿಗೆ ಏಕೀಕೃತ ರಕ್ಷಣಾ ಕೇಂದ್ರ.',
        },
        {
          title: 'ಭಾಷಾ ಸೇತುವೆ ಧ್ವನಿ ಟಿಪ್ಪಣಿ',
          desc: 'ನಾಗರಿಕರ ಮೂಲ ಕನ್ನಡ ಅಥವಾ ಹಿಂದಿ ಮಾತನ್ನು ಉಳಿಸಿಕೊಂಡು ಆಪರೇಟರ್‌ಗೆ ಸ್ಪಷ್ಟ ಅನುವಾದ ಒದಗಿಸುತ್ತದೆ.',
        },
      ],
      instructionsTitle: 'ನಾಗರಿಕರಿಗೆ ತುರ್ತು ವರದಿ ಮಾಡುವ ಸೂಚನೆಗಳು',
      instructions: [
        'ವರದಿ ಮಾಡುವ ಮೊದಲು ವಿದ್ಯುತ್ ಬೋರ್ಡ್‌ಗಳಿಂದ ದೂರವಿರುವ ಮೇಲಿನ ಸುರಕ್ಷಿತ ಮಹಡಿ ಅಥವಾ ಒಣ ಟೆರೇಸ್‌ಗೆ ತೆರಳಿ.',
        'ರಕ್ಷಣೆ ಬೇಕಾದ ಒಟ್ಟು ಜನರ ಸಂಖ್ಯೆ, ಗಾಯಗೊಂಡವರು, ಹಿರಿಯರು ಅಥವಾ ಮಕ್ಕಳ ವಿವರವನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ತಿಳಿಸಿ.',
        'ಸಾಧ್ಯವಾದರೆ ಬ್ರೌಸರ್ ಸ್ಥಳ ಅನುಮತಿ ನೀಡಿ, ಅಥವಾ ನಕ್ಷೆ ಪೂರ್ವವೀಕ್ಷಣೆಯಲ್ಲಿ ನಿಮ್ಮ ಬಡಾವಣೆಯನ್ನು ಗುರುತಿಸಿ.',
        'ರಕ್ಷಣಾ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲು ನಿಮ್ಮ ವಿಶಿಷ್ಟ Request ID (ಉದಾ: RM-2026-1041) ಅನ್ನು ಬರೆದಿಟ್ಟುಕೊಳ್ಳಿ.',
      ],
      operationsPreviewTitle: 'ಅಧಿಕೃತ ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಸಮನ್ವಯ',
      operationsPreviewDesc:
        'ಅಧಿಕೃತ ರಕ್ಷಣಾ ಆಪರೇಟರ್‌ಗಳು ಸುರಕ್ಷಿತ ಲಾಗಿನ್ ಮೂಲಕ SOS ವಿನಂತಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ದೋಣಿ, ವೈದ್ಯಕೀಯ, ಭೂ ಅಥವಾ ಹೆಲಿಕಾಪ್ಟರ್ ತಂಡಗಳನ್ನು ನಿಯೋಜಿಸುತ್ತಾರೆ.',
      openCommandDemo: 'ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಲಾಗಿನ್',
      recentSavedTitle: 'ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿದ SOS ವಿನಂತಿಗಳು',
      recentSavedSubtitle: 'ನೀವು ಸಲ್ಲಿಸಿದ SOS ವಿನಂತಿಗಳು ಇಲ್ಲಿ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಉಳಿಸಲ್ಪಡುತ್ತವೆ — ಖಾತೆಯ ಅಗತ್ಯವಿಲ್ಲ.',
    },
    sos: {
      title: 'ತುರ್ತು SOS ಅರ್ಜಿ (ಲಾಗಿನ್ ಅಗತ್ಯವಿಲ್ಲ)',
      subtitle:
        'ತಕ್ಷಣ ಸಲ್ಲಿಸಿ — ರಕ್ಷಣಾ ತಂಡಗಳು ನಿಮ್ಮನ್ನು ತಲುಪಲು ಕೇವಲ ಸಂಪರ್ಕ ಫೋನ್ ಸಂಖ್ಯೆ ಮತ್ತು ಸ್ಥಳ ಮಾತ್ರ ಕಡ್ಡಾಯವಾಗಿದೆ.',
      citizenName: 'ನಿಮ್ಮ ಹೆಸರು (ಐಚ್ಛಿಕ)',
      citizenNamePlaceholder: 'ಉದಾ., ಲಕ್ಷ್ಮಿ ದೇವಿ (ಐಚ್ಛಿಕ)',
      phone: 'ಸಂಪರ್ಕ ದೂರವಾಣಿ ಸಂಖ್ಯೆ',
      phonePlaceholder: 'ಉದಾ., +91 98450 11204',
      peopleCount: 'ರಕ್ಷಣೆ ಬೇಕಾದ ಜನರ ಸಂಖ್ಯೆ',
      description: 'ತುರ್ತು ಪರಿಸ್ಥಿತಿಯ ವಿವರ (ಐಚ್ಛಿಕ)',
      descriptionPlaceholder:
        'ಉದಾಹರಣೆ: ಮನೆಯ ಕೆಳ ಮಹಡಿಗೆ ನೀರು ನುಗ್ಗಿದೆ. ನಾಲ್ಕು ಜನರು ಮೇಲಿನ ಮಹಡಿಯಲ್ಲಿ ಸಿಲುಕಿದ್ದೇವೆ, ದೋಣಿ ಸಹಾಯ ಬೇಕು.',
      medicalInfo: 'ವೈದ್ಯಕೀಯ ತುರ್ತು ಅಥವಾ ಗಾಯಗಳು (ಐಚ್ಛಿಕ)',
      medicalInfoPlaceholder:
        'ಉದಾಹರಣೆ: ತಾಯಿಯ ಕಾಲಿಗೆ ಗಾಯವಾಗಿದೆ, ನಡೆಯಲು ಆಗುತ್ತಿಲ್ಲ ಅಥವಾ ಇನ್ಸುಲಿನ್ ಅಗತ್ಯವಿದೆ.',
      hasChildren: 'ಮಕ್ಕಳಿಗೆ ಸಹಾಯ ಬೇಕಾಗಿದೆ',
      hasElderly: 'ಹಿರಿಯರಿಗೆ (60+) ಸಹಾಯ ಬೇಕಾಗಿದೆ',
      hasDisabled: 'ಅಂಗವಿಕಲರಿಗೆ ಸಹಾಯ ಬೇಕಾಗಿದೆ',
      preferredLanguage: 'ಆದ್ಯತೆಯ ಭಾಷೆ',
      urgencyLabel: 'ಪರಿಸ್ಥಿತಿಯ ಗಂಭೀರತೆ',
      locationTitle: 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಹಂಚಿಕೊಳ್ಳಿ ಅಥವಾ ಆಯ್ಕೆಮಾಡಿ',
      shareLocationBtn: 'ನನ್ನ ಸ್ಥಳವನ್ನು ಪತ್ತೆಹಚ್ಚಿ',
      locationRequesting: 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳವನ್ನು ಪತ್ತೆಹಚ್ಚಲಾಗುತ್ತಿದೆ...',
      locationGranted: 'ಸ್ಥಳದ ಅನುಮತಿ ಸಿಕ್ಕಿದೆ (ಸಾಧನದ GPS ಪಡೆಯಲಾಗಿದೆ)',
      locationNotGranted:
        'ಇನ್ನೂ ಯಾವುದೇ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿಲ್ಲ — "ನನ್ನ ಸ್ಥಳವನ್ನು ಪತ್ತೆಹಚ್ಚಿ" ಒತ್ತಿರಿ, ವಿಳಾಸ ಹುಡುಕಿ, ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಗುರುತಿಸಿ ಅಥವಾ ಕೆಳಗೆ ಗ್ರಾಮ/ಪ್ರದೇಶ ನಮೂದಿಸಿ.',
      locationDenied:
        'ಸ್ಥಳದ ಅನುಮತಿಯನ್ನು ನಿರಾಕರಿಸಲಾಗಿದೆ ಅಥವಾ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಅನುಮತಿ ನೀಡಿ ಅಥವಾ ಕೆಳಗೆ ಸ್ಥಳವನ್ನು ಕೈಯಾರೆ ಆಯ್ಕೆಮಾಡಿ.',
      locationDeniedInstructions:
        'GPS ಸಕ್ರಿಯಗೊಳಿಸಲು: ಬ್ರೌಸರ್ ವಿಳಾಸ ಪಟ್ಟಿಯ ಪಕ್ಕದಲ್ಲಿರುವ ಲಾಕ್/ಸೆಟ್ಟಿಂಗ್ ಐಕಾನ್ ತೆರೆಯಿರಿ -> Location ಅನ್ನು "Allow" ಗೆ ಬದಲಿಸಿ -> ನಂತರ "ಅನುಮತಿ ಮರುಪರಿಶೀಲಿಸಿ" ಒತ್ತಿರಿ.',
      locationInsecureContext:
        'ಸ್ವಯಂಚಾಲಿತ GPS ಗೆ ಸುರಕ್ಷಿತ HTTPS ಸಂಪರ್ಕ ಅಗತ್ಯವಿದೆ. ದಯವಿಟ್ಟು HTTPS ಮೂಲಕ ತೆರೆಯಿರಿ ಅಥವಾ ಕೆಳಗೆ ಸ್ಥಳವನ್ನು ನಮೂದಿಸಿ.',
      locationCheckPermissionBtn: 'ಅನುಮತಿ ಮರುಪರಿಶೀಲಿಸಿ',
      locationRetryBtn: 'GPS ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
      locationUnavailable:
        'ಈ ಸಾಧನದಲ್ಲಿ ಸ್ಥಳ ಸೇವೆಗಳು ನಿಷ್ಕ್ರಿಯಗೊಂಡಿವೆ ಅಥವಾ ಲಭ್ಯವಿಲ್ಲ. ನಕ್ಷೆಯಲ್ಲಿ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಗ್ರಾಮ/ವಿಳಾಸವನ್ನು ಕೈಯಾರೆ ನಮೂದಿಸಿ.',
      locationUnsupported:
        'ನಿಮ್ಮ ಬ್ರೌಸರ್ ಸ್ವಯಂಚಾಲಿತ ಸ್ಥಳ ಪತ್ತೆಯನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ. ನಕ್ಷೆಯಲ್ಲಿ ಗುರುತಿಸಿ ಅಥವಾ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.',
      locationTimeout:
        'ಸ್ಥಳ ಪಡೆಯುವ ಸಮಯ ಮೀರಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ, ನಕ್ಷೆಯಲ್ಲಿ ಗುರುತಿಸಿ ಅಥವಾ ವಿಳಾಸ ನಮೂದಿಸಿ.',
      locationOffline:
        'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕ ಲಭ್ಯವಿಲ್ಲ. ಆನ್‌ಲೈನ್ ನಕ್ಷೆ ಲೋಡ್ ಆಗುವುದಿಲ್ಲ — ಸಾಧನದ GPS ಪ್ರಯತ್ನಿಸಲಾಗುತ್ತದೆ ಅಥವಾ ಆಫ್‌ಲೈನ್ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಗುರುತಿಸಿ ಕೆಳಗೆ ವಿಳಾಸ ನಮೂದಿಸಿ.',
      locationOfflineGpsCaptured:
        'ಆಫ್‌ಲೈನ್ ಮೋಡ್: ಸಾಧನದ GPS ನಿರ್ದೇಶಾಂಕಗಳನ್ನು ಪಡೆಯಲಾಗಿದೆ! ದಯವಿಟ್ಟು ಕೆಳಗೆ ನಿಮ್ಮ ಗ್ರಾಮ ಅಥವಾ ಗುರುತನ್ನು ನಮೂದಿಸಿ ದೃಢೀಕರಿಸಿ.',
      locationOfflineMapHint:
        'ನಿಮ್ಮ ಪ್ರದೇಶವನ್ನು ಗುರುತಿಸಲು ಆಫ್‌ಲೈನ್ ವಲಯ ನಕ್ಷೆಯಲ್ಲಿ ಕೆಂಪು SOS ಪಿನ್ ಕ್ಲಿಕ್ ಮಾಡಿ ಅಥವಾ ಎಳೆಯಿರಿ',
      locationClickMapPrompt: 'ಡ್ರ್ಯಾಗ್ ಮಾಡಬಹುದಾದ ರಕ್ಷಣಾ ಪಿನ್ ಇರಿಸಲು ನಕ್ಷೆಯ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ',
      locationMapsKeyError:
        'Google Maps ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. GPS ಬಳಸಿ, ವಲಯ ಪಿನ್ ಎಳೆಯಿರಿ ಅಥವಾ ಕೆಳಗೆ ವಿಳಾಸ ನಮೂದಿಸಿ.',
      locationReverseGeocodeError:
        'ನಿರ್ದೇಶಾಂಕಗಳಿಂದ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ವಿಳಾಸ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನಿರ್ದೇಶಾಂಕಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ — ದಯವಿಟ್ಟು ಕೆಳಗೆ ನಿಮ್ಮ ಗ್ರಾಮ ಅಥವಾ ಗುರುತನ್ನು ನಮೂದಿಸಿ.',
      locationReverseGeocoding: 'ವಿಳಾಸವನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ...',
      locationPinHint:
        '"ನನ್ನ ಸ್ಥಳವನ್ನು ಪತ್ತೆಹಚ್ಚಿ" ಒತ್ತಿರಿ, ಸ್ಥಳ ಹುಡುಕಿ, ನಕ್ಷೆಯಲ್ಲಿ ಕೆಂಪು ಪಿನ್ ಕ್ಲಿಕ್/ಡ್ರ್ಯಾಗ್ ಮಾಡಿ ಅಥವಾ ಗ್ರಾಮ/ಗುರುತನ್ನು ನಮೂದಿಸಿ.',
      locationAreaLabel: 'ಗ್ರಾಮ, ಪಟ್ಟಣ, ಪ್ರದೇಶ ಅಥವಾ ಗುರುತು',
      locationAddressPlaceholder: 'ನಿಮ್ಮ ಗ್ರಾಮ, ಪಟ್ಟಣ, ರಸ್ತೆ ಅಥವಾ ಹತ್ತಿರದ ಗುರುತನ್ನು ನಮೂದಿಸಿ...',
      locationSearchPlaceholder: 'ರಸ್ತೆ, ಗ್ರಾಮ, ಬಡಾವಣೆ ಅಥವಾ ಸ್ಥಳ ಹುಡುಕಿ...',
      locationSearchBtn: 'ಹುಡುಕಿ',
      locationDetectedCoords: 'ನಿರ್ದೇಶಾಂಕಗಳು',
      locationDetectedAddress: 'ಪತ್ತೆಯಾದ ವಿಳಾಸ',
      locationManualFallbackHint:
        'GPS ಅಥವಾ ನಕ್ಷೆ ಲಭ್ಯವಿಲ್ಲದಿದ್ದರೆ, ಮೇಲೆ ನಿಮ್ಮ ಗ್ರಾಮ/ಪ್ರದೇಶವನ್ನು ನಮೂದಿಸಿ ಮತ್ತು ವಲಯ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಗುರುತಿಸಿ.',
      locationConfirmBtn: 'ಆಯ್ಕೆಮಾಡಿದ ಸ್ಥಳವನ್ನು ದೃಢೀಕರಿಸಿ',
      locationConfirmedBadge: 'SOS ಗಾಗಿ ಸ್ಥಳ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿದೆ',
      locationChangeBtn: 'ಸ್ಥಳ ಬದಲಾಯಿಸಿ',
      submitSosBtn: 'SOS ವಿನಂತಿ ಸಲ್ಲಿಸಿ',
      submitting: 'ವಿನಂತಿ ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ...',
      successTitle: 'SOS ವಿನಂತಿಯನ್ನು ಉಳಿಸಲಾಗಿದೆ',
      successSubtitle: 'ಈ Request ID ಅನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಇಟ್ಟುಕೊಳ್ಳಿ. ಟ್ರ್ಯಾಕಿಂಗ್‌ಗಾಗಿ ನಿಮ್ಮ ಸ್ಥಳ ಮತ್ತು ತುರ್ತು ವಿವರಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ.',
      yourRequestId: 'ನಿಮ್ಮ ವಿಶಿಷ್ಟ SOS Request ID',
      savedOnDeviceNote:
        'ಈ Request ID ಅನ್ನು ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ನೀವು ಪುಟವನ್ನು ಮುಚ್ಚಿದರೂ "ವಿನಂತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ" ಪುಟದಲ್ಲಿ ಇದನ್ನು ನೋಡಬಹುದು.',
      trackNowBtn: 'ನನ್ನ ವಿನಂತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
      submitAnotherBtn: 'ಮತ್ತೊಂದು SOS ಸಲ್ಲಿಸಿ',
      errors: {
        nameRequired: 'ದಯವಿಟ್ಟು ಮಾನ್ಯ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.',
        phoneInvalid: 'ದಯವಿಟ್ಟು ಕನಿಷ್ಠ 7 ಅಂಕಿಗಳ ಮಾನ್ಯ ಫೋನ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.',
        peopleInvalid: 'ದಯವಿಟ್ಟು ಕನಿಷ್ಠ 1 ವ್ಯಕ್ತಿಯ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.',
        descriptionRequired: 'ದಯವಿಟ್ಟು ಪರಿಸ್ಥಿತಿಯನ್ನು ಸಂಕ್ಷಿಪ್ತವಾಗಿ ವಿವರಿಸಿ.',
        locationRequired: 'ಮಾನ್ಯವಾದ ಸ್ಥಳ ಅಗತ್ಯವಿದೆ. GPS ಬಳಸಿ, ನಕ್ಷೆಯಲ್ಲಿ ಗುರುತಿಸಿ, ಅಥವಾ ವಿಳಾಸ ನಮೂದಿಸಿ.',
      },
    },
    voiceAssistant: {
      title: 'AI ಧ್ವನಿ ತುರ್ತು ಸಹಾಯಕ',
      subtitle:
        'ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ ಸಹಜವಾಗಿ ಮಾತನಾಡಿ—ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ. ಸಹಾಯಕನು ಪ್ರಮುಖ ವಿವರಗಳನ್ನು ಸಂಗ್ರಹಿಸಿ SOS ಸಿದ್ಧಪಡಿಸುತ್ತಾನೆ.',
      micReady: 'ಮೈಕ್ರೋಫೋನ್ ಸಿದ್ಧವಾಗಿದೆ. ಮಾತನಾಡಲು "ಕೇಳಲು ಪ್ರಾರಂಭಿಸಿ" ಒತ್ತಿರಿ.',
      micListening: 'ಕೇಳಲಾಗುತ್ತಿದೆ... ದಯವಿಟ್ಟು ಮೈಕ್ರೋಫೋನ್‌ನಲ್ಲಿ ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ.',
      micUnsupported:
        'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ನೇರ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. AI ಸಹಾಯಕರೊಂದಿಗೆ ಮಾತನಾಡಲು ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಪಠ್ಯ ಪೆಟ್ಟಿಗೆ ಬಳಸಿ.',
      startListening: 'ಕೇಳಲು ಪ್ರಾರಂಭಿಸಿ',
      stopListening: 'ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ',
      speakResponseToggle: 'AI ಉತ್ತರವನ್ನು ಧ್ವನಿಯಲ್ಲಿ ಕೇಳಿ',
      playLatestVoice: 'ಇತ್ತೀಚಿನ ಉತ್ತರ ಕೇಳಿ',
      liveTranscriptLabel: 'ನೇರ ಧ್ವನಿ ಲಿಪ್ಯಂತರ',
      liveTranscriptEmpty: 'ನೀವು ಮಾತನಾಡಿದ ಪದಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ...',
      aiResponseLabel: 'ಇತ್ತೀಚಿನ ಸಹಾಯಕ ಮಾರ್ಗದರ್ಶನ',
      conversationHistory: 'ಸಂಭಾಷಣೆ ಇತಿಹಾಸ',
      textInputPlaceholder: 'ನಿಮ್ಮ ತುರ್ತು ಸಂದೇಶವನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ (ಅಥವಾ ಮೇಲಿನ ಮೈಕ್ ಬಳಸಿ)...',
      sendMessageBtn: 'ಕಳುಹಿಸಿ',
      samplePromptLabel: 'ಮಾದರಿ ನಾಗರಿಕ ಸಂದೇಶ:',
      samplePromptText:
        'Hello, I need emergency help. Flood water has entered my house. Four people are trapped upstairs. My mother is injured and cannot walk.',
      trySampleBtn: 'ಮಾದರಿ ಸಂದೇಶ ಪರೀಕ್ಷಿಸಿ',
      triageSummaryTitle: 'ಸಂಗ್ರಹಿಸಿದ SOS ಸಾರಾಂಶ',
      confirmSubmitSos: 'ದೃಢೀಕರಿಸಿ ಮತ್ತು SOS ಸಲ್ಲಿಸಿ',
      confirmNameLabel: 'ನಾಗರಿಕರ ಹೆಸರು',
      confirmPhoneLabel: 'ಸಂಪರ್ಕ ದೂರವಾಣಿ',
      confirmLocationBtn: 'ನನ್ನ ಸ್ಥಳ ಹಂಚಿಕೊಳ್ಳಿ',
      locationSharedTag: 'ಸ್ಥಳ ಹಂಚಲಾಗಿದೆ',
      greetingMessage:
        'ನಮಸ್ಕಾರ, ನಾನು ReliefMesh ತುರ್ತು ಸಹಾಯಕ. ದಯವಿಟ್ಟು ಏನಾಗಿದೆ, ಎಷ್ಟು ಜನರಿಗೆ ರಕ್ಷಣೆ ಬೇಕು ಮತ್ತು ಯಾರಿಗಾದರೂ ಗಾಯವಾಗಿದೆಯೇ ಎಂದು ತಿಳಿಸಿ.',
      speechErrorPrefix: 'ಮೈಕ್ರೋಫೋನ್ ಸೂಚನೆ:',
      aiErrorNotice: 'AI ಪ್ರಕ್ರಿಯೆ ದೋಷ:',
      submittedBanner: 'SOS ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿದೆ. Request ID:',
      editableTranscriptLabel: 'ಮಾತನಾಡಿದ ಪಠ್ಯ (ಕಳುಹಿಸುವ ಮೊದಲು ಬೇಕಿದ್ದರೆ ತಿದ್ದುಪಡಿ ಮಾಡಿ)',
      editableTranscriptHint: 'ತುರ್ತು ಸಹಾಯಕರಿಗೆ ಕಳುಹಿಸುವ ಮೊದಲು ತಪ್ಪಾದ ಪದಗಳನ್ನು ಇಲ್ಲಿ ಸರಿಪಡಿಸಿ.',
      sendTranscriptBtn: 'AI ಸಹಾಯಕರಿಗೆ ಕಳುಹಿಸಿ',
      readBackSummaryBtn: 'ಸಂಗ್ರಹಿಸಿದ ಮಾಹಿತಿಯನ್ನು ಓದಿ ಕೇಳಿ',
      readingBackLabel: 'ಸಾರಾಂಶವನ್ನು ಓದಿ ಹೇಳಲಾಗುತ್ತಿದೆ...',
      textFallbackToggle: 'ಪಠ್ಯ SOS ಅರ್ಜಿ ಬಳಸಿ',
      voiceModeTab: 'ಧ್ವನಿ ಸಹಾಯಕ',
      confirmPromptTitle: 'SOS ಕಳುಹಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ',
      confirmPromptCheckbox: 'ಈ ತುರ್ತು ವಿವರಗಳು ನಿಖರವಾಗಿವೆ ಮತ್ತು ರಕ್ಷಣಾ ತಂಡಗಳಿಗೆ ಕಳುಹಿಸಲು ಸಿದ್ಧವಾಗಿವೆ ಎಂದು ನಾನು ದೃಢೀಕರಿಸುತ್ತೇನೆ.',
      manualAddressLabel: 'ಪ್ರದೇಶ / ಗುರುತು (GPS ಲಭ್ಯವಿಲ್ಲದಿದ್ದರೆ)',
      manualAddressPlaceholder: 'ರಸ್ತೆ, ಕಟ್ಟಡ ಅಥವಾ ಹತ್ತಿರದ ಪ್ರವಾಹ ಗುರುತನ್ನು ನಮೂದಿಸಿ...',
      hasDisabledLabel: 'ಅಂಗವಿಕಲರು ಇದ್ದಾರೆ',
    },
    track: {
      title: 'ನನ್ನ SOS ವಿನಂತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
      subtitle: 'ನಿಮ್ಮ Request ID ಮತ್ತು ಫೋನ್ ಸಂಖ್ಯೆಯ ಮೂಲಕ ನೇರ ರಕ್ಷಣಾ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ, ಅಥವಾ ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿದ SOS ವಿನಂತಿಗಳನ್ನು ನೋಡಿ.',
      inputPlaceholder: 'SOS ID ನಮೂದಿಸಿ (ಉದಾ: RM-2026-7K9M4P2X)',
      searchBtn: 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
      sampleIdsLabel: 'ಉಳಿಸಿದ Request IDಗಳು:',
      emptyDatabaseMessage: 'ಯಾವುದೇ SOS ವಿನಂತಿಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಅದರ ಸ್ಥಿತಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲು SOS ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಿ.',
      notFoundTitle: 'ಯಾವುದೇ ಹೊಂದಾಣಿಕೆಯ ವಿನಂತಿ ಕಂಡುಬಂದಿಲ್ಲ',
      notFoundBody: 'ಈ ID ಮತ್ತು ಫೋನ್ ವಿವರಗಳಿಗೆ ಹೊಂದುವ ಸಕ್ರಿಯ SOS ವಿನಂತಿ ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
      requestIdLabel: 'Request ID',
      currentStatusLabel: 'ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ',
      assignedTeamLabel: 'ನಿಯೋಜಿತ ರಕ್ಷಣಾ ತಂಡ',
      unassignedTeam: 'ಇನ್ನೂ ನಿಯೋಜಿಸಲಾಗಿಲ್ಲ — ರವಾನೆಗೆ ಕಾಯುತ್ತಿದೆ',
      timelineTitle: 'ರಕ್ಷಣಾ ಪ್ರಗತಿ ಕಾಲಾನುಕ್ರಮ',
      latestUpdateLabel: 'ಇತ್ತೀಚಿನ ಮಾಹಿತಿ',
      peopleAffectedLabel: 'ತೊಂದರೆಗೀಡಾದ ಜನರು',
      locationLabel: 'ವರದಿ ಮಾಡಿದ ಸ್ಥಳ',
      signedInCitizenLabel: 'ಅನಾಮಧೇಯ ಸಾಧನ ಸೆಷನ್',
      switchCitizenLabel: 'ಲಾಗಿನ್ ಅಗತ್ಯವಿಲ್ಲ',
      myRequestsTitle: 'ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿದ SOS ವಿನಂತಿಗಳು',
      myRequestsSubtitle: 'ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಉಳಿಸಲಾಗಿದೆ ಆದ್ದರಿಂದ ಟ್ಯಾಬ್ ಮುಚ್ಚಿದರೂ ನಿಮ್ಮ Request ID ಸುರಕ್ಷಿತವಾಗಿರುತ್ತದೆ.',
      selectAllLabel: 'ಎಲ್ಲಾ ಆಯ್ಕೆಮಾಡಿ',
      selectedCountLabel: 'ಆಯ್ಕೆಮಾಡಲಾಗಿದೆ',
      deleteSelectedBtn: 'ಆಯ್ಕೆಮಾಡಿದವುಗಳನ್ನು ಅಳಿಸಿ',
      deleteSingleBtn: 'ಅಳಿಸಿ',
      confirmDeleteTitle: 'SOS ಅಳಿಸುವಿಕೆಯನ್ನು ದೃಢೀಕರಿಸಿ',
      confirmDeleteBody: 'ಈ ಕೆಳಗಿನ SOS ವಿನಂತಿ(ಗಳನ್ನು) ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿ ಬಯಸುವಿರಾ?',
      confirmDeleteHint: 'ಆಯ್ಕೆಮಾಡಿದ ವಿನಂತಿಗಳನ್ನು ಮಾತ್ರ ನಿಮ್ಮ ಸಕ್ರಿಯ ಪಟ್ಟಿಯಿಂದ ತೆಗೆದುಹಾಕಲಾಗುತ್ತದೆ. ನೀವು ನಂತರ ಅವುಗಳನ್ನು "ಇತ್ತೀಚೆಗೆ ಅಳಿಸಿದವು" ವಿಭಾಗದಿಂದ ಮರುಪಡೆಯಬಹುದು.',
      confirmDeleteBtn: 'ಅಳಿಸುವುದನ್ನು ದೃಢೀಕರಿಸಿ',
      deletingLabel: 'ಅಳಿಸಲಾಗುತ್ತಿದೆ...',
      deletedSectionBtn: 'ಇತ್ತೀಚೆಗೆ ಅಳಿಸಿದವು',
      deletedSectionTitle: 'ಇತ್ತೀಚೆಗೆ ಅಳಿಸಿದ ವಿನಂತಿಗಳು (ಮರುಪಡೆಯಬಹುದು)',
      deletedEmpty: 'ಈ ಸಾಧನದಲ್ಲಿ ಅಳಿಸಲಾದ ಯಾವುದೇ ವಿನಂತಿಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
      deletedAtLabel: 'ಅಳಿಸಿದ ಸಮಯ',
      restoreBtn: 'ಮರುಸ್ಥಾಪಿಸಿ',
      restoreAllBtn: 'ಎಲ್ಲಾ ಮರುಸ್ಥಾಪಿಸಿ',
      otherOwnerReadonly: 'Request ID + ಫೋನ್ ಸಂಖ್ಯೆ ಮೂಲಕ ಪರಿಶೀಲಿಸಲಾಗಿದೆ (ವೀಕ್ಷಣೆ ಮಾತ್ರ)',
      inspectBtn: 'ಟ್ರ್ಯಾಕ್',
      phoneVerifyLabel: 'ಫೋನ್ ಸಂಖ್ಯೆ (ಅಥವಾ ಕೊನೆಯ 4 ಅಂಕೆಗಳು)',
      phoneVerifyPlaceholder: 'SOS ಫೋನ್‌ನ ಕೊನೆಯ 4+ ಅಂಕೆಗಳು',
      phoneVerifyHint: 'ಗೌಪ್ಯತೆಗಾಗಿ, SOS ನಲ್ಲಿ ನಮೂದಿಸಿದ ಫೋನ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ (ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಉಳಿಸದಿದ್ದರೆ).',
      verificationError: 'ಫೋನ್ ಅಂಕೆಗಳು ಈ SOS ವಿನಂತಿಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ.',
      deviceSavedBadge: 'ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ',
    },
    command: {
      title: 'ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಕಮಾಂಡ್ ಸೆಂಟರ್',
      subtitle: 'ಬರುತ್ತಿರುವ SOS ವಿನಂತಿಗಳನ್ನು ಗಮನಿಸಿ, AI ಸಾರಾಂಶ ಓದಿ, ತಂಡಗಳನ್ನು ನಿಯೋಜಿಸಿ ಮತ್ತು ಸ್ಥಿತಿ ನವೀಕರಿಸಿ.',
      kpiTotal: 'ಒಟ್ಟು SOS ವಿನಂತಿಗಳು',
      kpiCritical: 'ಅತ್ಯಂತ ಗಂಭೀರ',
      kpiHigh: 'ಹೆಚ್ಚಿನ ಆದ್ಯತೆ',
      kpiPending: 'ಬಾಕಿ ರಕ್ಷಣೆಗಳು',
      kpiActive: 'ಸಕ್ರಿಯ ಕಾರ್ಯಾಚರಣೆಗಳು',
      kpiCompleted: 'ಪೂರ್ಣಗೊಂಡ ರಕ್ಷಣೆಗಳು',
      searchPlaceholder: 'ID, ಹೆಸರು, ಸ್ಥಳ ಅಥವಾ ವೈದ್ಯಕೀಯ ಟಿಪ್ಪಣಿಯಿಂದ ಹುಡುಕಿ...',
      filterUrgency: 'ಎಲ್ಲಾ ಗಂಭೀರತೆಗಳು',
      filterStatus: 'ಎಲ್ಲಾ ಸ್ಥಿತಿಗಳು',
      sortBy: 'ವಿಂಗಡಣೆ',
      sortNewest: 'ಹೊಸದು ಮೊದಲು',
      sortUrgency: 'ಅತಿ ಹೆಚ್ಚಿನ ಗಂಭೀರತೆ',
      sortPeople: 'ಹೆಚ್ಚು ಜನರು ತೊಂದರೆಯಲ್ಲಿ',
      tableHeaders: {
        id: 'Request ID',
        citizen: 'ನಾಗರಿಕ',
        people: 'ಜನರು',
        description: 'ತುರ್ತು ವಿವರ',
        urgency: 'ಗಂಭೀರತೆ',
        medical: 'ವೈದ್ಯಕೀಯ ಅಗತ್ಯ',
        location: 'ಸ್ಥಳ',
        time: 'ಸಮಯ',
        status: 'ಸ್ಥಿತಿ',
        actions: 'ಕ್ರಿಯೆಗಳು',
      },
      incidentDetailsTitle: 'ಘಟನೆ ಕಮಾಂಡ್ ವಿವರಗಳು',
      aiSummaryTitle: 'AI ತುರ್ತು ಸಾರಾಂಶ',
      generateAiSummary: 'AI ಸಾರಾಂಶ ನವೀಕರಿಸಿ',
      generatingAiSummary: 'Gemini ವಿಶ್ಲೇಷಿಸುತ್ತಿದೆ...',
      assignTeamTitle: 'ರಕ್ಷಣಾ ತಂಡ ನಿಯೋಜಿಸಿ',
      selectTeam: 'ರಕ್ಷಣಾ ತಂಡ ಆಯ್ಕೆಮಾಡಿ...',
      assignTeamBtn: 'ತಂಡ ನಿಯೋಜಿಸಿ',
      updateStatusTitle: 'ರಕ್ಷಣಾ ಸ್ಥಿತಿ ನವೀಕರಿಸಿ',
      updateStatusBtn: 'ಸ್ಥಿತಿ ನವೀಕರಿಸಿ',
      statusNotePlaceholder: 'ನಾಗರಿಕ ಟೈಮ್‌ಲೈನ್‌ಗಾಗಿ ಐಚ್ಛಿಕ ಟಿಪ್ಪಣಿ...',
      deleteSelectedDemoBtn: 'ಆಯ್ದ ಡೆಮೋ SOS ಅಳಿಸಿ',
      confirmDeleteDemoTitle: 'ಆಯ್ದ ಟೆಸ್ಟ್/ಡೆಮೋ SOS ದಾಖಲೆಗಳನ್ನು ಅಳಿಸಿ',
      confirmDeleteDemoBody: 'ಆಯ್ದ ಟೆಸ್ಟ್/ಡೆಮೋ SOS ದಾಖಲೆಗಳು ಮಾತ್ರ ಅಳಿಸಲ್ಪಡುತ್ತವೆ. ನಿಜವಾದ ನಾಗರಿಕ SOS ವಿನಂತಿಗಳು ಸುರಕ್ಷಿತವಾಗಿರುತ್ತವೆ.',
      confirmDeleteDemoHint: 'ಆಯ್ದ ಟೆಸ್ಟ್/ಡೆಮೋ SOS IDಗಳು:',
      addOperatorBtn: 'ಹೊಸ ಆಪರೇಟರ್ ಸೇರಿಸಿ',
      citizenVoiceNotesTitle: 'ಸಂಬಂಧಿತ ನಾಗರಿಕ ಧ್ವನಿ ಟಿಪ್ಪಣಿ ಮತ್ತು ಅನುವಾದ',
      noVoiceNotesForIncident: 'ಈ SOS ವಿನಂತಿಗೆ ಇನ್ನೂ ಯಾವುದೇ ಧ್ವನಿ ಟಿಪ್ಪಣಿಗಳಿಲ್ಲ.',
      openMapBtn: 'ರಕ್ಷಣಾ ನಕ್ಷೆ ತೆರೆಯಿರಿ',
      manageTeamsBtn: 'ರಕ್ಷಣಾ ತಂಡಗಳನ್ನು ನಿರ್ವಹಿಸಿ',
      selectedDemoLabel: 'ಡೆಮೋ ಆಯ್ಕೆ',
    },
    map: {
      title: 'ಕಾರ್ಯಾಚರಣಾ ಪ್ರವಾಹ ರಕ್ಷಣಾ ನಕ್ಷೆ',
      subtitle: 'ಮಾದರಿ ಪ್ರದರ್ಶನ ಘಟನೆಗಳು, ನಾಗರಿಕರ ಸಾಧನ ಸ್ಥಳ (ಅನುಮತಿ ಇದ್ದಾಗ) ಮತ್ತು ತಂಡದ ವಲಯಗಳನ್ನು ತೋರಿಸುವ ಸಂವಾದಾತ್ಮಕ ನಕ್ಷೆ.',
      prototypeNotice:
        'ಕಾರ್ಯಾಚರಣಾ ರಕ್ಷಣಾ ನಕ್ಷೆ: ಬಳಕೆದಾರರು ಸಲ್ಲಿಸಿದ SOS ಗುರುತುಗಳು ಅವರ ನಿಖರ ಉಳಿಸಿದ ನಿರ್ದೇಶಾಂಕಗಳಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ. "ಮಾದರಿ ಡೆಮೋ ಗುರುತು" ದಾಖಲೆಗಳು ತರಬೇತಿ ಉದಾಹರಣೆಗಳಾಗಿವೆ.',
      legendTitle: 'ತುರ್ತು ಮಟ್ಟ ಸೂಚಿ',
      shareDeviceLocation: 'ನನ್ನ ಸಾಧನ ಸ್ಥಳ ಹಂಚಿಕೊಳ್ಳಿ',
      deviceLocationActive: 'ಸಾಧನ ಸ್ಥಳ ಸಕ್ರಿಯವಾಗಿದೆ',
      deviceLocationInactive: 'ಸಾಧನ ಸ್ಥಳ ಹಂಚಲಾಗಿಲ್ಲ',
      searchPlaceholder: 'ವಲಯ, ID ಅಥವಾ ಹೆಸರು ಹುಡುಕಿ...',
      filterAllUrgency: 'ಎಲ್ಲಾ ಆದ್ಯತೆಗಳು',
      incidentPanelTitle: 'ಆಯ್ಕೆಮಾಡಿದ ಘಟನೆ ವಿವರ',
      selectMarkerHint: 'ವಿವರ, ಗಂಭೀರತೆ ಮತ್ತು ನಿಯೋಜಿತ ತಂಡ ನೋಡಲು ನಕ್ಷೆಯ ಮೇಲಿನ ಯಾವುದೇ ಗುರುತನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ.',
      teamsPanelTitle: 'ನಿಯೋಜಿತ ಮತ್ತು ಸಿದ್ಧ ತಂಡಗಳು',
      sampleMarkerTag: 'ಮಾದರಿ ಡೆಮೋ ಗುರುತು',
      deviceMarkerTag: 'ನಿಮ್ಮ ಹಂಚಿದ ಸ್ಥಳ',
      inspectInCommand: 'ಕಮಾಂಡ್ ಸೆಂಟರ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ',
    },
    teams: {
      title: 'ರಕ್ಷಣಾ ತಂಡ ನಿರ್ವಹಣೆ',
      subtitle: 'ದೋಣಿ ರಕ್ಷಣೆ, ವೈದ್ಯಕೀಯ, ಭೂ ಬೆಂಬಲ ಮತ್ತು ಹೆಲಿಕಾಪ್ಟರ್ ತಂಡಗಳನ್ನು ಪ್ರವಾಹ ವಲಯಗಳಲ್ಲಿ ಸಮನ್ವಯಗೊಳಿಸಿ.',
      filterCategory: 'ಎಲ್ಲಾ ವಿಭಾಗಗಳು',
      filterAvailability: 'ಎಲ್ಲಾ ಲಭ್ಯತೆ',
      teamId: 'ತಂಡದ ID',
      category: 'ವಿಭಾಗ',
      availability: 'ಲಭ್ಯತೆ',
      currentAssignment: 'ಪ್ರಸ್ತುತ ನಿಯೋಜನೆ',
      operationalStatus: 'ಕಾರ್ಯಾಚರಣೆ ಸ್ಥಿತಿ',
      baseZone: 'ಮೂಲ ವಲಯ',
      personnel: 'ಸಿಬ್ಬಂದಿ',
      noneAssigned: 'ನಿಯೋಜಿಸಲಾಗಿಲ್ಲ',
      assignToIncident: 'ಘಟನೆಗೆ ನಿಯೋಜಿಸಿ',
      selectIncident: 'SOS ಘಟನೆ ಆಯ್ಕೆಮಾಡಿ...',
      updateAvailability: 'ಲಭ್ಯತೆ',
      confirmAssign: 'ನಿಯೋಜನೆ ದೃಢಪಡಿಸಿ',
      addTeamTitle: 'ಹೊಸ ರಕ್ಷಣಾ ತಂಡ ಸೇರಿಸಿ',
      teamNamePlaceholder: 'ತಂಡದ ಹೆಸರು (ಉದಾ: ಪಶ್ಚಿಮ ವಲಯ ದೋಣಿ ತಂಡ 03)',
      baseZonePlaceholder: 'ಮೂಲ ವಲಯ (ಉದಾ: ಸೆಕ್ಟರ್ 2 · ನಾರ್ತ್ ವಿಯರ್)',
      addTeamBtn: 'ರಕ್ಷಣಾ ತಂಡ ಸೇರಿಸಿ',
    },
    voiceNotes: {
      title: 'ಬಹುಭಾಷಾ ಧ್ವನಿ ಟಿಪ್ಪಣಿ ಮತ್ತು ಅನುವಾದ',
      subtitle: 'ನಾಗರಿಕರು ಮತ್ತು ರಕ್ಷಣಾ ತಂಡಗಳ ನಡುವಿನ ಭಾಷಾ ಅಂತರವನ್ನು ಕಡಿಮೆ ಮಾಡಿ. ಮೂಲ ಪಠ್ಯವು ಅನುವಾದದೊಂದಿಗೆ ಸುರಕ್ಷಿತವಾಗಿರುತ್ತದೆ.',
      composerTitle: 'ಧ್ವನಿ ಟಿಪ್ಪಣಿ ರೆಕಾರ್ಡ್ ಅಥವಾ ಬರೆಯಿರಿ',
      linkedRequest: 'ಸಂಬಂಧಿತ SOS ವಿನಂತಿ',
      senderRoleLabel: 'ಮಾತನಾಡುವವರು',
      citizenSpeaker: 'ನಾಗರಿಕ',
      operatorSpeaker: 'ರಕ್ಷಣಾ ಆಪರೇಟರ್',
      originalLanguageLabel: 'ಮೂಲ ಭಾಷೆ',
      targetLanguageLabel: 'ರಕ್ಷಣಾ ತಂಡದ ಆದ್ಯತೆಯ ಭಾಷೆ',
      recordVoiceBtn: 'ಧ್ವನಿ ಟಿಪ್ಪಣಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ',
      stopRecordingBtn: 'ರೆಕಾರ್ಡಿಂಗ್ ನಿಲ್ಲಿಸಿ',
      recordingInProgress: 'ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ...',
      transcribeAudioBtn: 'AI ಮೂಲಕ ಪಠ್ಯಕ್ಕೆ ಪರಿವರ್ತಿಸಿ',
      transcribing: 'ಧ್ವನಿ ಲಿಪ್ಯಂತರವಾಗುತ್ತಿದೆ...',
      transcriptLabel: 'ಮೂಲ ಸಂದೇಶ ಪಠ್ಯ',
      transcriptPlaceholder: 'ಮೇಲೆ ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ ಅಥವಾ ಮೂಲ ಭಾಷೆಯಲ್ಲಿ ಸಂದೇಶ ಟೈಪ್ ಮಾಡಿ...',
      sendNoteBtn: 'ಕಳುಹಿಸಿ ಮತ್ತು ಅನುವಾದಿಸಿ',
      translateBtn: 'ಆಯ್ದ ಭಾಷೆಗೆ ಅನುವಾದಿಸಿ',
      translating: 'ಅನುವಾದಿಸಲಾಗುತ್ತಿದೆ...',
      originalMessageHeader: 'ಮೂಲ ಸಂದೇಶ (ಸುರಕ್ಷಿತ)',
      translatedMessageHeader: 'ಅನುವಾದಿತ ಪಠ್ಯ',
      playOriginalAudio: 'ಮೂಲ ಧ್ವನಿ ಕೇಳಿ',
      playTranslatedAudio: 'ಅನುವಾದಿತ ಧ್ವನಿ ಕೇಳಿ',
      generatingTts: 'ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
      noAudioNotice: 'ರೆಕಾರ್ಡ್ ಮಾಡಿದ ಧ್ವನಿ ಇಲ್ಲ; ಸ್ಪೀಚ್ ಸಿಂಥೆಸಿಸ್ / AI ಧ್ವನಿ ಬಳಸಲಾಗುತ್ತಿದೆ.',
      micPermissionError: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ ಅಥವಾ ಲಭ್ಯವಿಲ್ಲ.',
    },
    auth: {
      fullNameLabel: 'ಪೂರ್ಣ ಹೆಸರು',
      emailLabel: 'ಇಮೇಲ್ ವಿಳಾಸ',
      phoneLabel: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
      identifierOperatorLabel: 'ಆಪರೇಟರ್ ಇಮೇಲ್ ಅಥವಾ ಯೂಸರ್‌ನೇಮ್',
      usernameLabel: 'ಆಪರೇಟರ್ ಯೂಸರ್‌ನೇಮ್',
      passwordLabel: 'ಪಾಸ್‌ವರ್ಡ್',
      signInBtn: 'ಲಾಗಿನ್ ಮಾಡಿ',
      operatorOnlyNote: 'ನಾಗರಿಕರಿಗೆ ಯಾವುದೇ ಖಾತೆ ಅಥವಾ ಲಾಗಿನ್ ಅಗತ್ಯವಿಲ್ಲ. ಕೇವಲ ಅಧಿಕೃತ ರಕ್ಷಣಾ ಆಪರೇಟರ್‌ಗಳು ಮಾತ್ರ ಇಲ್ಲಿ ಲಾಗಿನ್ ಆಗುತ್ತಾರೆ.',
      operatorLoginTitle: 'ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಲಾಗಿನ್',
      operatorLoginSubtitle: 'ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿಗೆ ಮಾತ್ರ. ಕಮಾಂಡ್ ಸೆಂಟರ್ ಪ್ರವೇಶಿಸಲು ನಿಮ್ಮ ಆಪರೇಟರ್ ಇಮೇಲ್ ಅಥವಾ ಯೂಸರ್‌ನೇಮ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.',
      operatorSignInBtn: 'ಕಮಾಂಡ್ ಸೆಂಟರ್‌ಗೆ ಲಾಗಿನ್ ಆಗಿ',
      operatorSetupTitle: 'ಪ್ರಾರಂಭಿಕ ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಸೆಟಪ್',
      operatorSetupSubtitle: 'ಇನ್ನೂ ಯಾವುದೇ ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಖಾತೆ ಇಲ್ಲ. ಮೊದಲ ಅಧಿಕೃತ ಆಪರೇಟರ್ ಖಾತೆಯನ್ನು ರಚಿಸಿ. ರಚಿಸಿದ ನಂತರ ಈ ಸೆಟಪ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಲಾಕ್ ಆಗುತ್ತದೆ.',
      operatorSetupBtn: 'ಮೊದಲ ಆಪರೇಟರ್ ರಚಿಸಿ ಮತ್ತು ಮುಂದುವರಿಯಿರಿ',
      addOperatorTitle: 'ಹೊಸ ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಖಾತೆ ರಚಿಸಿ',
      addOperatorSubtitle: 'ಮತ್ತೊಬ್ಬ ಅಧಿಕೃತ ರಕ್ಷಣಾ ಆಪರೇಟರ್‌ಗಾಗಿ ಲಾಗಿನ್ ವಿವರಗಳನ್ನು ರಚಿಸಿ. ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಿರಬೇಕು.',
      createOperatorBtn: 'ಆಪರೇಟರ್ ಖಾತೆ ರಚಿಸಿ',
      goToOperatorLogin: 'ನೀವು ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಆಗಿದ್ದೀರಾ? ಆಪರೇಟರ್ ಲಾಗಿನ್‌ಗೆ ಹೋಗಿ',
      backToCitizenHome: 'ತುರ್ತು ಸಹಾಯ ಬೇಕೇ? ನಾಗರಿಕ ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ (ಲಾಗಿನ್ ಅಗತ್ಯವಿಲ್ಲ)',
    },
    notifications: {
      sosSubmitted: 'SOS ವಿನಂತಿ ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಾಗಿದೆ.',
      statusUpdated: 'ಘಟನೆಯ ಸ್ಥಿತಿ ನವೀಕರಿಸಲಾಗಿದೆ.',
      teamAssigned: 'ಘಟನೆಗೆ ರಕ್ಷಣಾ ತಂಡವನ್ನು ನಿಯೋಜಿಸಲಾಗಿದೆ.',
      teamAvailabilityUpdated: 'ತಂಡದ ಲಭ್ಯತೆ ನವೀಕರಿಸಲಾಗಿದೆ.',
      voiceNoteAdded: 'ಧ್ವನಿ ಟಿಪ್ಪಣಿ ಸಂವಹನ ಲಾಗ್‌ಗೆ ಸೇರಿಸಲಾಗಿದೆ.',
      translationReady: 'ಅನುವಾದ ಪೂರ್ಣಗೊಂಡಿದೆ.',
      locationShared: 'ಸಾಧನದ ಸ್ಥಳ ಪಡೆಯಲಾಗಿದೆ.',
      requestsDeleted: 'ಆಯ್ಕೆಮಾಡಿದ SOS ವಿನಂತಿ(ಗಳನ್ನು) ತೆಗೆದುಹಾಕಲಾಗಿದೆ.',
      requestsRestored: 'SOS ವಿನಂತಿಯನ್ನು ನಿಮ್ಮ ಸಕ್ರಿಯ ಪಟ್ಟಿಗೆ ಮರುಸ್ಥಾಪಿಸಲಾಗಿದೆ.',
      deleteUnauthorized: 'ಬೇರೊಬ್ಬ ನಾಗರಿಕರ SOS ವಿನಂತಿಯನ್ನು ಬದಲಾಯಿಸಲು ನಿಮಗೆ ಅನುಮತಿಯಿಲ್ಲ.',
      signedIn: 'ಯಶಸ್ವಿಯಾಗಿ ಲಾಗಿನ್ ಆಗಲಾಗಿದೆ.',
      signedOut: 'ಸುರಕ್ಷಿತವಾಗಿ ಲಾಗ್ ಔಟ್ ಆಗಲಾಗಿದೆ.',
      operatorCreated: 'ಹೊಸ ರಕ್ಷಣಾ ಆಪರೇಟರ್ ಖಾತೆ ರಚಿಸಲಾಗಿದೆ.',
      demoSosDeleted: 'ಆಯ್ದ ಟೆಸ್ಟ್/ಡೆಮೋ SOS ದಾಖಲೆಗಳನ್ನು ಅಳಿಸಲಾಗಿದೆ.',
      teamAdded: 'ಹೊಸ ರಕ್ಷಣಾ ತಂಡ ನೋಂದಣಿಯಾಗಿದೆ.',
    },
  },
};
