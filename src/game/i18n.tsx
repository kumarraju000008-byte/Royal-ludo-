import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { PlayerColor } from './ludoEngine';
import type { PlayerGender } from './playerProfileService';
import type { GiftId } from '../components/ChatGiftCatalog';

export type AppLanguage = 'hi' | 'en' | 'hinglish' | 'mr' | 'bn' | 'ta' | 'te' | 'gu';

export interface LanguageOption {
  id: AppLanguage;
  nativeName: string;
  englishName: string;
  shortCode: string;
  htmlLang: string;
}

export const LANGUAGES: LanguageOption[] = [
  { id: 'hi', nativeName: 'हिंदी', englishName: 'Hindi', shortCode: 'हिं', htmlLang: 'hi' },
  { id: 'en', nativeName: 'English', englishName: 'English', shortCode: 'EN', htmlLang: 'en' },
  { id: 'hinglish', nativeName: 'Hinglish', englishName: 'Hindi + English', shortCode: 'HG', htmlLang: 'hi-Latn' },
  { id: 'mr', nativeName: 'मराठी', englishName: 'Marathi', shortCode: 'म', htmlLang: 'mr' },
  { id: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', shortCode: 'বাং', htmlLang: 'bn' },
  { id: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', shortCode: 'த', htmlLang: 'ta' },
  { id: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', shortCode: 'తె', htmlLang: 'te' },
  { id: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', shortCode: 'ગુ', htmlLang: 'gu' },
];

const STORAGE_KEY = 'royal-ludo-lang';

function getInitialLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as AppLanguage | null;
    if (saved && LANGUAGES.some((l) => l.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read failure
  }
  return 'hi';
}

export interface TranslationPack {
  appName: string;
  loadingApp: string;
  changeLanguage: string;
  chooseLanguageTitle: string;
  chooseLanguageSub: string;
  languageChangedNote: string;
  close: string;

  // Common & Header
  profile: string;
  login: string;
  profileSet: string;
  addNamePhoto: string;
  tapForOnline: string;
  profileAriaSignedIn: string;
  profileAriaSignedOut: string;
  musicOnAria: string;
  musicOffAria: string;
  soundOnAria: string;
  soundOffAria: string;
  openChatAria: string;
  chatLabel: string;
  voiceLabel: string;
  voiceLiveLabel: (count: number) => string;

  // Title Screen & Modes
  welcomeTitle: string;
  welcomeSignedIn: string;
  welcomeSignedOut: string;
  hostessAlt: string;
  modeOnlineTitle: string;
  modeOnlineSub: string;
  modeFriendsTitle: string;
  modeFriendsSub: string;
  modeComputerTitle: string;
  modeComputerSub: string;
  modePassPlayTitle: string;
  modePassPlaySub: string;
  voiceChatBtn: string;
  inviteFriendsBtn: string;
  linkCopied: string;
  rulesHelpBtn: string;
  shareTitle: string;
  shareText: string;

  // Bottom Nav
  navMainAria: string;
  navProfile: string;
  navFriendsRoom: string;
  navHome: string;
  navOnline: string;
  navRules: string;

  // Computer & Pass & Play Sheets
  computerSheetTitle: string;
  bot1v1Title: string;
  bot1v1Sub: string;
  bot1v3Title: string;
  bot1v3Sub: string;
  playBtn: string;
  passPlaySheetTitle: string;
  pp2p: string;
  pp4p: string;
  seatHuman: string;
  seatBot: string;
  seatOff: string;
  startGameBtn: string;
  playerNameAria: (colorName: string) => string;

  // Gameplay HUD & Status
  onlineMatchTag: (matchId: string) => string;
  offlineMatchTag: string;
  openMenu: string;
  menuLabel: string;
  pauseLabel: string;
  recentMoves: string;
  rollDiceBtn: string;
  rollingDiceBtn: string;
  selectTokenBtn: string;
  movingTokenBtn: string;
  waitingBtn: string;
  rollValueLabel: string;
  yourTurn: string;
  botThinking: string;
  pleaseWait: string;
  rolling: string;
  chooseToken: string;
  moving: string;
  waitingStatus: string;
  homeProgress: (home: number, total?: number) => string;
  outProgress: (count: number) => string;
  cutsProgress: (count: number) => string;
  finishedRank: (rank: number) => string;
  tokenTooltipHome: string;
  tokenTooltipOut: string;
  tokenTooltipYard: string;
  initialPrompt: string;
  offlineStarted: (count: number) => string;
  turnPrompt: (name: string) => string;
  rolledMoveOne: (name: string, val: number, tokenNum: number) => string;
  rolledMoveSelect: (name: string, val: number) => string;
  noMovesMsg: (name: string, val: number) => string;
  threeSixesMsg: (name: string) => string;
  bonusCut: string;
  bonusHome: string;
  bonusSix: string;
  bonusTurnMsg: (reason: string, name: string) => string;
  winMatchMsg: (name: string) => string;
  tokenMovedMsg: (name: string, tokenNum: number) => string;
  tokenExitedMsg: (name: string, tokenNum: number) => string;
  tokenHomeMsg: (name: string, tokenNum: number) => string;
  tokenCapturedMsg: (name: string, victims: string) => string;
  rollDiceAria: (colorLabel: string) => string;
  diceShowsAria: (val: number) => string;

  // Colors & Genders
  colors: Record<PlayerColor, string>;
  genders: Record<PlayerGender, string>;

  // Pause & Victory Modals
  matchPaused: string;
  rulesRefTitle: string;
  rulesList: string[];
  resumeMatch: string;
  restartMatch: string;
  mainMenu: string;
  matchComplete: string;
  playerWins: (name: string) => string;
  statRolls: (n: number) => string;
  statSixes: (n: number) => string;
  statCuts: (n: number) => string;
  playAgain: string;
  changeSetup: string;

  // Auth Gate
  authHostessTitle: string;
  authHostessSub: string;
  authHeroHeadline: string;
  authHeroSub: string;
  authTabGoogle: string;
  authTabPhone: string;
  authGoogleBtn: string;
  authGoogleBusy: string;
  authOpenFullTab: string;
  authGoogleFootnote: string;
  authPhoneLabel: string;
  authSendOtp: string;
  authSendingOtp: string;
  authPhoneFootnote: string;
  authOtpLabel: string;
  authChangeNumber: string;
  authVerifyOtp: string;
  authVerifyingOtp: string;
  authContinueOffline: string;
  authOpenNewTabBtn: string;
  authRedirectBtn: string;
  authCodePrefix: string;
  authErrInvalidPhone: string;
  authErrInvalidOtp: string;
  authErrNoPopupResponseIframe: string;
  authErrNoPopupResponse: string;
  authErrPopupBlockedIframe: string;
  authErrPopupBlocked: string;
  authErrPopupClosed: string;
  authErrUnauthorizedDomain: (host: string) => string;
  authErrPhoneNotAllowed: string;
  authErrBillingNotEnabled: string;
  authErrCaptchaFailed: string;
  authErrBadPhone: string;
  authErrTooMany: string;
  authErrNetwork: string;
  authErrBadCode: string;
  authErrGeneric: string;

  // Profile Setup
  profileTitle: string;
  profileDefaultName: string;
  profileUploadPhoto: string;
  profileUseEmoji: string;
  profileNameLabel: string;
  profileNamePlaceholder: string;
  profileGenderLabel: string;
  profileEmojiLabel: string;
  profileSaveBtn: string;
  profileSavingBtn: string;
  profileSwitchAccount: string;
  profileErrNameRequired: string;
  profileErrPhoto: string;
  profileErrPermission: string;
  profileErrSaveFailed: string;

  // Online Lobby
  lobbyTitleWaiting: string;
  lobbyTitlePrivate: string;
  lobbyTitleQuick: string;
  connecting: string;
  lobbySignInTitle: string;
  lobbySignInDesc: string;
  lobbySignInBtn: string;
  lobbySigningIn: string;
  lobbyPublicRoomTag: string;
  lobbyPrivateRoomTag: string;
  lobbyWaitingCount: (joined: number, max: number) => string;
  lobbyCodeCopied: string;
  lobbyCopyCode: string;
  lobbyLinkCopied: string;
  lobbySendFriend: string;
  lobbyJoinedPlayers: string;
  lobbyWaitingPlayer: string;
  lobbyRoleHost: string;
  lobbyRoleReady: string;
  lobbyRoleEmpty: string;
  lobbyStarting: string;
  lobbyStartWithBots: string;
  lobbyStartNow: string;
  lobbySearchingAiCountdown: (seconds: number) => string;
  lobbyAiFallbackHint: string;
  lobbyAiWaitMore: string;
  lobbyAiAutoPaused: string;
  lobbyAiResumeAuto: string;
  lobbyAiJoinedStartMsg: (names: string) => string;
  typingStatus: (name: string) => string;
  onlinePlayerLabel: string;
  tableChatTitle: string;
  opponentPlaying: string;
  lobbyChatVoice: string;
  lobbyLeaveRoom: string;
  lobbySelectPlayers: string;
  lobbyPlayerCountOption: (n: number) => string;
  lobbySearching: string;
  lobbyQuickMatchBtn: string;
  lobbyCreating: string;
  lobbyCreatePrivateBtn: string;
  lobbyJoinByCodeLabel: string;
  lobbyJoinCodePlaceholder: string;
  lobbyJoinBtn: string;
  lobbyOpenMatchesTitle: string;
  lobbyNoOpenMatches: string;
  lobbyHostMatchTitle: (name: string) => string;
  lobbyTableMeta: (joined: number, max: number, id: string) => string;
  lobbyErrNeedVerified: string;
  lobbyErrLoadList: string;
  lobbyErrFindMatch: string;
  lobbyErrCreateRoom: string;
  lobbyErrJoinRoom: string;
  lobbyErrStartGame: string;
  lobbyErrPermission: (base: string) => string;
  lobbyErrQuota: string;
  lobbyErrOffline: string;

  // Chat & Voice Drawer
  chatDrawerTitle: string;
  chatSignInTitle: string;
  chatSignInDesc: string;
  chatSignOut: string;
  chatLounge: string;
  chatNewRoom: string;
  chatRoomPlaceholder: string;
  chatVoiceTitle: string;
  chatVoiceEmpty: string;
  chatVoiceCount: (n: number) => string;
  chatVoiceJoin: string;
  chatVoiceJoining: string;
  chatVoiceMuted: string;
  chatVoiceMicOn: string;
  chatVoiceLeave: string;
  chatYouTag: (name: string) => string;
  chatEmptyMessages: string;
  chatGiftTag: string;
  chatSendGift: string;
  chatMsgPlaceholder: string;
  chatErrRoomNotFound: string;
  chatErrInvalidCode: string;
  chatErrSendMsg: string;
  chatErrSendGift: string;
  quickChats: string[];
  gifts: Record<GiftId, { label: string; caption: string }>;

  // Offline, PWA, Legal, ErrorBoundary
  offlineBanner: string;
  pwaInstallCompact: string;
  pwaInstallFull: string;
  pwaTitleIOS: string;
  pwaTitleDefault: string;
  pwaIOS1: string;
  pwaIOS2: string;
  pwaIOS3: string;
  pwaIframeIntro: string;
  pwaIframe1: string;
  pwaIframe2: string;
  pwaBrowser1: string;
  pwaBrowser2: string;
  pwaBrowser3: string;
  pwaOpenTab: string;
  pwaCopied: string;
  pwaCopyLink: string;
  legalTitle: string;
  legalTabAbout: string;
  legalTabPrivacy: string;
  legalTabTerms: string;
  legalAbout1: string;
  legalAbout2: string;
  legalPrivacy1: string;
  legalPrivacy2: string;
  legalPrivacy3: string;
  legalTerms1: string;
  legalTerms2: string;
  errorTitle: string;
  errorDesc: string;
  errorRetry: string;
}

const hi: TranslationPack = {
  appName: 'रॉयल लूडो',
  loadingApp: 'रॉयल लूडो लोड हो रहा है...',
  changeLanguage: 'भाषा',
  chooseLanguageTitle: 'अपनी भाषा चुनें',
  chooseLanguageSub: 'गेम के सभी बटन और संदेश आपकी चुनी हुई भाषा में दिखेंगे',
  languageChangedNote: 'भाषा कभी भी बदली जा सकती है',
  close: 'बंद करें',

  profile: 'प्रोफ़ाइल',
  login: 'लॉगिन करें',
  profileSet: 'प्रोफाइल सेट',
  addNamePhoto: 'नाम व फोटो लगाएं',
  tapForOnline: 'ऑनलाइन के लिए टैप',
  profileAriaSignedIn: 'अपनी प्रोफाइल देखें या बदलें',
  profileAriaSignedOut: 'Google या फ़ोन से लॉगिन करें',
  musicOnAria: 'संगीत बंद करें',
  musicOffAria: 'संगीत चालू करें',
  soundOnAria: 'आवाज़ बंद करें',
  soundOffAria: 'आवाज़ चालू करें',
  openChatAria: 'वॉइस और लाइव चैट खोलें',
  chatLabel: 'चैट',
  voiceLabel: 'वॉइस',
  voiceLiveLabel: (c) => `वॉइस (${c})`,

  welcomeTitle: 'नमस्ते! रॉयल लूडो में आपका स्वागत है',
  welcomeSignedIn: 'ऑनलाइन खेलें, दोस्तों को रूम कोड भेजें और वॉइस चैट का मज़ा लें!',
  welcomeSignedOut: 'नीचे से अपना पसंदीदा गेम चुनें या प्रोफ़ाइल के लिए लॉगिन करें!',
  hostessAlt: 'मुस्कुराती हुई महिला नमस्ते करके रॉयल लूडो में आपका स्वागत कर रही हैं',
  modeOnlineTitle: 'PLAY ONLINE',
  modeOnlineSub: 'ऑनलाइन मैचिंग',
  modeFriendsTitle: 'PLAY WITH FRIENDS',
  modeFriendsSub: 'प्राइवेट रूम कोड',
  modeComputerTitle: 'COMPUTER',
  modeComputerSub: 'ऑफ़लाइन बॉट मैच',
  modePassPlayTitle: 'PASS N PLAY',
  modePassPlaySub: 'एक फ़ोन पर 2–4 दोस्त',
  voiceChatBtn: 'वॉइस चैट',
  inviteFriendsBtn: 'दोस्त बुलाएं',
  linkCopied: 'लिंक कॉपी!',
  rulesHelpBtn: 'नियम / मदद',
  shareTitle: 'रॉयल लूडो – Royal Ludo',
  shareText: 'आओ मेरे साथ रॉयल लूडो खेलो — ऑनलाइन रूम, मैचिंग और वॉइस चैट के साथ!',

  navMainAria: 'मुख्य नेविगेशन',
  navProfile: 'प्रोफ़ाइल',
  navFriendsRoom: 'दोस्त रूम',
  navHome: 'होम',
  navOnline: 'ऑनलाइन',
  navRules: 'नियम',

  computerSheetTitle: 'कंप्यूटर (बॉट) के साथ खेलें',
  bot1v1Title: '1 बनाम 1 बॉट',
  bot1v1Sub: 'तेज़ मुकाबला · 2 खिलाड़ी',
  bot1v3Title: '1 बनाम 3 बॉट',
  bot1v3Sub: 'क्लासिक 4 खिलाड़ी बोर्ड',
  playBtn: 'खेलें',
  passPlaySheetTitle: 'Pass & Play (लोकल खिलाड़ी)',
  pp2p: '2 दोस्त (आमने-सामने)',
  pp4p: '4 दोस्त (पूरा बोर्ड)',
  seatHuman: 'इंसान',
  seatBot: 'बॉट',
  seatOff: 'बंद',
  startGameBtn: 'गेम शुरू करें',
  playerNameAria: (c) => `${c} खिलाड़ी का नाम`,

  onlineMatchTag: (id) => `ऑनलाइन · ${id}`,
  offlineMatchTag: 'ऑफलाइन मैच',
  openMenu: 'मेन्यू खोलें',
  menuLabel: 'मेन्यू',
  pauseLabel: 'रोकें',
  recentMoves: 'हाल की चालें',
  rollDiceBtn: 'पासा घुमाएं',
  rollingDiceBtn: 'घूम रहा...',
  selectTokenBtn: 'गोटी चुनें',
  movingTokenBtn: 'चल रही...',
  waitingBtn: 'प्रतीक्षा...',
  rollValueLabel: 'अंक',
  yourTurn: 'आपकी बारी',
  botThinking: 'बॉट चल रहा है',
  pleaseWait: 'इंतज़ार करें',
  rolling: 'पासा घूम रहा...',
  chooseToken: 'गोटी चुनें',
  moving: 'चाल चल रही है',
  waitingStatus: 'प्रतीक्षा',
  homeProgress: (h, t = 4) => `घर ${h}/${t}`,
  outProgress: (c) => `बाहर ${c}`,
  cutsProgress: (c) => `काटे ${c}`,
  finishedRank: (r) => `स्थान #${r}`,
  tokenTooltipHome: 'घर पहुँच गई',
  tokenTooltipOut: 'बोर्ड पर',
  tokenTooltipYard: 'बेस में',
  initialPrompt: 'पासा घुमाकर खेल शुरू करें',
  offlineStarted: (c) => `ऑफलाइन मैच शुरू · ${c} खिलाड़ी`,
  turnPrompt: (n) => `${n} की बारी — पासा घुमाएं`,
  rolledMoveOne: (n, v, t) => `${n} का ${v} आया — गोटी #${t} चलें`,
  rolledMoveSelect: (n, v) => `${n} का ${v} आया — गोटी चुनें`,
  noMovesMsg: (n, v) => `${n} का ${v} आया — कोई चाल नहीं`,
  threeSixesMsg: (n) => `लगातार तीन 6! ${n} की बारी रद्द`,
  bonusCut: 'काटने का बोनस!',
  bonusHome: 'होम बोनस!',
  bonusSix: '6 आया!',
  bonusTurnMsg: (reason, n) => `${reason} ${n} फिर खेलेंगे`,
  winMatchMsg: (n) => `${n} मैच जीत गए!`,
  tokenMovedMsg: (n, t) => `${n} ने गोटी #${t} चली`,
  tokenExitedMsg: (n, t) => `${n} ने गोटी #${t} बाहर निकाली`,
  tokenHomeMsg: (n, t) => `${n} की गोटी #${t} घर पहुँची!`,
  tokenCapturedMsg: (n, v) => `${n} ने ${v} की गोटी काटी!`,
  rollDiceAria: (c) => `${c} के लिए पासा घुमाएं`,
  diceShowsAria: (v) => `पासे पर ${v} आया`,

  colors: { red: 'लाल', green: 'हरा', yellow: 'पीला', blue: 'नीला' },
  genders: { male: 'पुरुष', female: 'महिला', other: 'अन्य', unspecified: '' },

  matchPaused: 'मैच रुका हुआ है',
  rulesRefTitle: 'क्लासिक लूडो नियम',
  rulesList: [
    '1. बेस से गोटी बाहर निकालने के लिए पासे पर 6 आना जरूरी है।',
    '2. 6 आने, विपक्षी की गोटी काटने या गोटी घर पहुँचने पर बोनस बारी मिलती है।',
    '3. लगातार तीन बार 6 आने पर तीसरी बारी रद्द हो जाती है।',
    '4. रंगीन शुरुआती खाने और सितारे वाले खाने सुरक्षित हैं — यहाँ गोटी नहीं कटती।',
    '5. बीच के होम त्रिकोण में जाने के लिए ठीक उतने ही अंक आने जरूरी हैं।',
  ],
  resumeMatch: 'खेल जारी रखें',
  restartMatch: 'फिर से शुरू करें',
  mainMenu: 'मुख्य लॉबी',
  matchComplete: 'मैच समाप्त',
  playerWins: (n) => `${n} जीत गए!`,
  statRolls: (n) => `${n} पासे`,
  statSixes: (n) => `${n} छक्के`,
  statCuts: (n) => `${n} काटे`,
  playAgain: 'फिर खेलें',
  changeSetup: 'लॉबी में जाएं',

  authHostessTitle: 'नमस्ते! आइए खेलें रॉयल लूडो',
  authHostessSub: 'लॉगिन करें, अपनी प्रोफाइल सजाएं और दोस्तों के साथ पासा फेंकें!',
  authHeroHeadline: 'अपने दोस्तों के साथ खेलो लूडो और एन्जॉय करो वॉइस चैट के साथ!',
  authHeroSub: 'खेल शुरू करने और अपनी प्रोफाइल (नाम, फोटो, इमोजी) बनाने के लिए Google या फ़ोन नंबर से लॉगिन करें।',
  authTabGoogle: 'Google अकाउंट',
  authTabPhone: 'फ़ोन नंबर (OTP)',
  authGoogleBtn: 'Google से तुरंत लॉगिन करें',
  authGoogleBusy: 'लॉगिन हो रहा है...',
  authOpenFullTab: 'पॉपअप ब्लॉक हो तो पूरे ब्राउज़र में खोलें',
  authGoogleFootnote: 'एक क्लिक में सुरक्षित लॉगिन — फिर अपना नाम, जेंडर व फोटो सेट करें।',
  authPhoneLabel: 'मोबाइल नंबर डालें',
  authSendOtp: 'OTP भेजें',
  authSendingOtp: 'OTP भेजा जा रहा है...',
  authPhoneFootnote: 'फ़ोन OTP के लिए Firebase Console में Phone Sign-in चालू होना जरूरी है। तुरंत खेलने के लिए Google से लॉगिन करें।',
  authOtpLabel: 'SMS से आया 6 अंकों का OTP डालें',
  authChangeNumber: 'नंबर बदलें',
  authVerifyOtp: 'वेरिफाई करें',
  authVerifyingOtp: 'जांच हो रही...',
  authContinueOffline: 'लॉबी में वापस जाएं (बिना लॉगिन ऑफ़लाइन खेलें)',
  authOpenNewTabBtn: 'नए टैब में खोलकर लॉगिन करें',
  authRedirectBtn: 'रीडायरेक्ट से लॉगिन करें',
  authCodePrefix: 'कोड',
  authErrInvalidPhone: 'सही मोबाइल नंबर डालें (जैसे 10 अंकों का नंबर)।',
  authErrInvalidOtp: '6 अंकों का OTP कोड डालें।',
  authErrNoPopupResponseIframe: 'Google लॉगिन पॉपअप का जवाब नहीं मिला। कृपया नीचे दिए गए बटन से पूरे ब्राउज़र टैब में खोलकर लॉगिन करें।',
  authErrNoPopupResponse: 'Google पॉपअप का जवाब नहीं मिला। कृपया नीचे "रीडायरेक्ट से लॉगिन करें" बटन दबाएं।',
  authErrPopupBlockedIframe: 'ब्राउज़र ने प्रिव्यू बॉक्स के अंदर Google लॉगिन पॉपअप रोक दिया है। नीचे दिए गए बटन से ऐप को पूरे ब्राउज़र टैब में खोलकर लॉगिन करें।',
  authErrPopupBlocked: 'ब्राउज़र ने Google पॉपअप रोक दिया है। नीचे "रीडायरेक्ट से लॉगिन करें" दबाएं।',
  authErrPopupClosed: 'Google लॉगिन विंडो पूरी होने से पहले बंद हो गई। दोबारा प्रयास करें या नए टैब में खोलें।',
  authErrUnauthorizedDomain: (h) => `यह डोमेन (${h}) Firebase Authorized Domains में जुड़ा नहीं है।`,
  authErrPhoneNotAllowed: 'फ़ोन OTP लॉगिन अभी Firebase Console में चालू नहीं है। कृपया Google अकाउंट से लॉगिन करें।',
  authErrBillingNotEnabled: 'फ़ोन SMS OTP भेजने के लिए Firebase में Blaze प्लान जरूरी है। तुरंत खेलने के लिए Google से लॉगिन करें।',
  authErrCaptchaFailed: 'सिक्योरिटी (reCAPTCHA) जांच पूरी नहीं हो सकी। पूरे ब्राउज़र टैब में खोलकर प्रयास करें।',
  authErrBadPhone: 'मोबाइल नंबर सही नहीं है — कृपया देश कोड (जैसे +91) और 10 अंक जांचें।',
  authErrTooMany: 'बहुत अधिक प्रयास हो गए हैं। थोड़ी देर बाद कोशिश करें या Google से लॉगिन करें।',
  authErrNetwork: 'नेटवर्क कनेक्शन नहीं मिल रहा है। इंटरनेट जांचकर दोबारा प्रयास करें।',
  authErrBadCode: 'OTP गलत है या समय समाप्त हो गया है। नया OTP मंगाकर डालें।',
  authErrGeneric: 'लॉगिन में समस्या आ रही है, कृपया दोबारा प्रयास करें।',

  profileTitle: 'अपनी खिलाड़ी प्रोफाइल बनाएं',
  profileDefaultName: 'खिलाड़ी',
  profileUploadPhoto: 'फोटो लगाएं',
  profileUseEmoji: 'इमोजी चुनें',
  profileNameLabel: 'आपका नाम (जो सभी खिलाड़ियों को दिखेगा)',
  profileNamePlaceholder: 'अपना नाम लिखें',
  profileGenderLabel: 'जेंडर चुनें',
  profileEmojiLabel: 'पसंदीदा इमोजी चुनें',
  profileSaveBtn: 'प्रोफाइल सेव करें और खेलें',
  profileSavingBtn: 'सेव हो रहा है...',
  profileSwitchAccount: 'दूसरा नंबर / अकाउंट बदलें (लॉगआउट)',
  profileErrNameRequired: 'कृपया अपना नाम लिखें।',
  profileErrPhoto: 'फोटो अपलोड नहीं हो सकी, दूसरी फोटो चुनें।',
  profileErrPermission: 'प्रोफाइल सेव करने की अनुमति नहीं मिली। कृपया दोबारा लॉगिन करें।',
  profileErrSaveFailed: 'प्रोफाइल सेव नहीं हो सकी, कृपया इंटरनेट जांचकर दोबारा कोशिश करें।',

  lobbyTitleWaiting: 'ऑनलाइन वेटिंग रूम',
  lobbyTitlePrivate: 'दोस्तों के साथ प्राइवेट रूम',
  lobbyTitleQuick: 'ऑनलाइन मैचिंग',
  connecting: 'कनेक्ट हो रहा है...',
  lobbySignInTitle: 'ऑनलाइन खेलने के लिए साइन-इन करें',
  lobbySignInDesc: 'Google से साइन-इन करें और प्राइवेट रूम कोड बनाकर दोस्तों या अन्य खिलाड़ियों के साथ लाइव लूडो खेलें।',
  lobbySignInBtn: 'Google से साइन-इन करें',
  lobbySigningIn: 'साइन-इन हो रहा है...',
  lobbyPublicRoomTag: 'पब्लिक मैचिंग रूम',
  lobbyPrivateRoomTag: 'प्राइवेट रूम कोड',
  lobbyWaitingCount: (j, m) => `${j}/${m} खिलाड़ी जुड़े हैं · पूरे होते ही मैच शुरू होगा`,
  lobbyCodeCopied: 'कोड कॉपी हुआ',
  lobbyCopyCode: 'कोड कॉपी करें',
  lobbyLinkCopied: 'लिंक कॉपी हुआ',
  lobbySendFriend: 'दोस्त को भेजें',
  lobbyJoinedPlayers: 'जुड़े खिलाड़ी',
  lobbyWaitingPlayer: 'नए खिलाड़ी की प्रतीक्षा...',
  lobbyRoleHost: 'होस्ट',
  lobbyRoleReady: 'तैयार',
  lobbyRoleEmpty: 'खाली',
  lobbyStarting: 'शुरू हो रहा है...',
  lobbyStartWithBots: 'तुरंत मैच शुरू करें',
  lobbyStartNow: 'गेम शुरू करें',
  lobbySearchingAiCountdown: (s) => `ऑनलाइन खिलाड़ी खोज रहे हैं... ${s}s`,
  lobbyAiFallbackHint: 'आपके लिए उपलब्ध ऑनलाइन खिलाड़ी जोड़े जा रहे हैं...',
  lobbyAiWaitMore: 'और इंतज़ार करें',
  lobbyAiAutoPaused: 'ऑटो मैचिंग रुकी है — दोस्तों के जुड़ने की प्रतीक्षा जारी है',
  lobbyAiResumeAuto: 'ऑटो मैचिंग चालू करें',
  lobbyAiJoinedStartMsg: (names) => `${names} जुड़ गए — मैच शुरू!`,
  typingStatus: (name) => `${name} टाइप कर रहे हैं...`,
  onlinePlayerLabel: 'खिलाड़ी',
  tableChatTitle: 'लाइव टेबल चैट',
  opponentPlaying: 'खेल रहे हैं...',
  lobbyChatVoice: 'चैट / वॉइस',
  lobbyLeaveRoom: 'रूम छोड़ें',
  lobbySelectPlayers: 'खिलाड़ी चुनें',
  lobbyPlayerCountOption: (n) => `${n} खिलाड़ी`,
  lobbySearching: 'खोज रहा है...',
  lobbyQuickMatchBtn: 'तुरंत मैच खोजें',
  lobbyCreating: 'बन रहा है...',
  lobbyCreatePrivateBtn: 'प्राइवेट रूम बनाएं',
  lobbyJoinByCodeLabel: 'दोस्त के रूम कोड से जुड़ें',
  lobbyJoinCodePlaceholder: 'जैसे LUDO-4A2B',
  lobbyJoinBtn: 'जुड़ें',
  lobbyOpenMatchesTitle: 'खुले ऑनलाइन मैच (लाइव)',
  lobbyNoOpenMatches: 'तुरंत ऑनलाइन मैच खेलने के लिए ऊपर "तुरंत मैच खोजें" दबाएं!',
  lobbyHostMatchTitle: (n) => `${n} का मैच`,
  lobbyTableMeta: (j, m, id) => `${j}/${m} खिलाड़ी · ${id}`,
  lobbyErrNeedVerified: 'ऑनलाइन खेलने के लिए सत्यापित Google या फ़ोन अकाउंट से लॉगिन करें।',
  lobbyErrLoadList: 'लाइव मैच सूची लोड नहीं हो सकी।',
  lobbyErrFindMatch: 'मैच खोजने में समस्या आई, दोबारा कोशिश करें।',
  lobbyErrCreateRoom: 'रूम बनाने में समस्या आई।',
  lobbyErrJoinRoom: 'रूम से जुड़ने में समस्या आई।',
  lobbyErrStartGame: 'गेम शुरू करने में समस्या आई।',
  lobbyErrPermission: (b) => `${b} (अनुमति नहीं मिली — कृपया दोबारा लॉगिन करें)।`,
  lobbyErrQuota: 'दैनिक डेटाबेस सीमा पूरी हो गई है, कृपया कल फिर प्रयास करें।',
  lobbyErrOffline: 'इंटरनेट या सर्वर कनेक्शन कमजोर है, कृपया जांचकर दोबारा कोशिश करें।',

  chatDrawerTitle: 'वॉइस और लाइव चैट',
  chatSignInTitle: 'दोस्तों के साथ चैट और वॉइस कॉल',
  chatSignInDesc: 'Google से साइन-इन करें और रूम कोड बनाकर दोस्तों के साथ लाइव चैट, गिफ्ट व वॉइस चैट का मज़ा लें।',
  chatSignOut: 'साइन-आउट',
  chatLounge: 'लाउंज',
  chatNewRoom: 'नया रूम',
  chatRoomPlaceholder: 'रूम कोड डालें (जैसे LUDO-4A2B)',
  chatVoiceTitle: 'वॉइस चैट',
  chatVoiceEmpty: 'अभी कोई वॉइस कॉल में नहीं है',
  chatVoiceCount: (n) => `${n} खिलाड़ी वॉइस पर जुड़े हैं`,
  chatVoiceJoin: 'वॉइस जुड़ें',
  chatVoiceJoining: 'जुड़ रहा है...',
  chatVoiceMuted: 'म्यूट है',
  chatVoiceMicOn: 'माइक ऑन',
  chatVoiceLeave: 'छोड़ें',
  chatYouTag: (n) => `${n} (आप)`,
  chatEmptyMessages: 'अभी कोई संदेश नहीं है। बातचीत शुरू करने के लिए नमस्ते लिखें!',
  chatGiftTag: 'रॉयल लूडो गिफ्ट',
  chatSendGift: 'गिफ्ट भेजें',
  chatMsgPlaceholder: 'संदेश लिखें...',
  chatErrRoomNotFound: 'रूम नहीं मिला।',
  chatErrInvalidCode: 'सही रूम कोड डालें (3-32 अक्षर/अंक)।',
  chatErrSendMsg: 'संदेश नहीं भेजा जा सका।',
  chatErrSendGift: 'गिफ्ट नहीं भेजा जा सका।',
  quickChats: ['गुड लक!', 'बढ़िया चाल!', '6 आया!', 'आपकी बारी!', 'शाबाश!'],
  gifts: {
    crown: { label: 'ताज', caption: 'रॉयल ताज भेजा' },
    dice: { label: 'लकी 6', caption: 'लकी सिक्स पासा भेजा' },
    trophy: { label: 'ट्रॉफी', caption: 'गोल्डन ट्रॉफी भेजी' },
    flower: { label: 'फूल', caption: 'गेंदे की माला भेजी' },
    tea: { label: 'चाय', caption: 'मसाला चाय भेजी' },
    clap: { label: 'शाबाश', caption: 'ताली बजाकर बधाई दी' },
  },

  offlineBanner: 'ऑफ़लाइन मोड — लोकल खेल तैयार है',
  pwaInstallCompact: 'इंस्टॉल',
  pwaInstallFull: 'ऐप इंस्टॉल करें',
  pwaTitleIOS: 'iPhone / iPad पर इंस्टॉल करें',
  pwaTitleDefault: 'रॉयल लूडो इंस्टॉल करें',
  pwaIOS1: '1. इस गेम को Safari ब्राउज़र में खोलें।',
  pwaIOS2: '2. Safari में नीचे Share बटन दबाएं।',
  pwaIOS3: '3. Add to Home Screen पर टैप करके Add दबाएं।',
  pwaIframeIntro: 'प्रिव्यू बॉक्स के अंदर ऐप इंस्टॉल नहीं होता। पहले पूरे ब्राउज़र टैब में खोलें:',
  pwaIframe1: '1. नीचे "ब्राउज़र टैब में खोलें" दबाएं।',
  pwaIframe2: '2. फिर Install App या ब्राउज़र मेन्यू (⋮) → Install Royal Ludo चुनें।',
  pwaBrowser1: '1. अपने ब्राउज़र का मेन्यू (⋮) खोलें।',
  pwaBrowser2: '2. Install Royal Ludo या Add to Home Screen चुनें।',
  pwaBrowser3: '3. अब होम स्क्रीन से सीधे खेलें, बिना इंटरनेट के भी!',
  pwaOpenTab: 'ब्राउज़र टैब में खोलें',
  pwaCopied: 'कॉपी हुआ',
  pwaCopyLink: 'लिंक कॉपी करें',

  legalTitle: 'रॉयल लूडो जानकारी',
  legalTabAbout: 'परिचय',
  legalTabPrivacy: 'गोपनीयता',
  legalTabTerms: 'नियम',
  legalAbout1: 'रॉयल लूडो पारंपरिक पचीसी और लूडो के नियमों पर आधारित 2 से 4 खिलाड़ियों का क्लासिक बोर्ड गेम है। कंप्यूटर बॉट या दोस्तों के साथ ऑनलाइन व ऑफलाइन खेलें।',
  legalAbout2: 'इसमें 52-खानों का असली ट्रैक, सुरक्षित स्टार ज़ोन, गोटी काटने का बोनस, लगातार तीन 6 का नियम, ध्वनि व वॉइस चैट शामिल हैं।',
  legalPrivacy1: 'डेटा संग्रहण: ऑफलाइन गेम आपके डिवाइस में ही चलता है। ऑनलाइन मोड केवल Google/फ़ोन लॉगिन, प्रोफाइल कार्ड और रूम मैच के लिए Firebase का उपयोग करता है।',
  legalPrivacy2: 'स्थानीय सेटिंग्स: आपकी आवाज़, संगीत और भाषा की पसंद आपके ब्राउज़र के localStorage में सुरक्षित रहती है।',
  legalPrivacy3: 'विज्ञापन: पब्लिक होस्ट पर विज्ञापन चालू होने पर तृतीय-पक्ष भागीदार अपनी नीतियों के अनुसार कुकीज़ का उपयोग कर सकते हैं।',
  legalTerms1: 'केवल मनोरंजन: रॉयल लूडो केवल मनोरंजन के लिए बनाया गया बोर्ड गेम है। इसमें असली पैसों का दांव या जुआ शामिल नहीं है।',
  legalTerms2: 'निष्पक्ष खेल: सभी पासे के अंक और मैच परिणाम निष्पक्ष रूप से रीयल-टाइम में तय होते हैं।',

  errorTitle: 'कनेक्शन में रुकावट',
  errorDesc: 'अभी ऑनलाइन सेवा से जुड़ने में समस्या आ रही है। कृपया दोबारा प्रयास करें।',
  errorRetry: 'दोबारा कोशिश करें',
};

const en: TranslationPack = {
  appName: 'Royal Ludo',
  loadingApp: 'Loading Royal Ludo...',
  changeLanguage: 'Language',
  chooseLanguageTitle: 'Choose Your Language',
  chooseLanguageSub: 'All menus, buttons, and match updates will appear in your chosen language',
  languageChangedNote: 'You can switch languages anytime',
  close: 'Close',

  profile: 'Profile',
  login: 'Sign In',
  profileSet: 'Profile Ready',
  addNamePhoto: 'Set Name & Photo',
  tapForOnline: 'Tap for Online',
  profileAriaSignedIn: 'View or edit your player profile',
  profileAriaSignedOut: 'Sign in with Google or Phone',
  musicOnAria: 'Mute background music',
  musicOffAria: 'Play background music',
  soundOnAria: 'Mute sound effects',
  soundOffAria: 'Enable sound effects',
  openChatAria: 'Open Voice & Live Chat',
  chatLabel: 'Chat',
  voiceLabel: 'Voice',
  voiceLiveLabel: (c) => `Voice (${c})`,

  welcomeTitle: 'Namaste! Welcome to Royal Ludo',
  welcomeSignedIn: 'Play online, share room codes with friends, and enjoy live voice chat!',
  welcomeSignedOut: 'Pick a game mode below or sign in to customize your profile!',
  hostessAlt: 'Smiling hostess greeting you with Namaste to Royal Ludo',
  modeOnlineTitle: 'PLAY ONLINE',
  modeOnlineSub: 'Quick Matchmaking',
  modeFriendsTitle: 'PLAY WITH FRIENDS',
  modeFriendsSub: 'Private Room Code',
  modeComputerTitle: 'COMPUTER',
  modeComputerSub: 'Offline AI Bots',
  modePassPlayTitle: 'PASS N PLAY',
  modePassPlaySub: '2–4 Friends Local',
  voiceChatBtn: 'Voice Chat',
  inviteFriendsBtn: 'Invite',
  linkCopied: 'Copied!',
  rulesHelpBtn: 'Rules / Info',
  shareTitle: 'Royal Ludo',
  shareText: 'Come play Royal Ludo with me — online rooms, matchmaking, and voice chat!',

  navMainAria: 'Main Navigation',
  navProfile: 'Profile',
  navFriendsRoom: 'Friends',
  navHome: 'Home',
  navOnline: 'Online',
  navRules: 'Rules',

  computerSheetTitle: 'Play vs Computer (Bots)',
  bot1v1Title: '1 vs 1 Bot',
  bot1v1Sub: 'Fast Duel · 2 Players',
  bot1v3Title: '1 vs 3 Bots',
  bot1v3Sub: 'Classic 4-Player Board',
  playBtn: 'Play',
  passPlaySheetTitle: 'Pass & Play (Local Players)',
  pp2p: '2 Players (Opposite)',
  pp4p: '4 Players (Full Board)',
  seatHuman: 'Human',
  seatBot: 'Bot',
  seatOff: 'Off',
  startGameBtn: 'Start Match',
  playerNameAria: (c) => `${c} player name`,

  onlineMatchTag: (id) => `Online · ${id}`,
  offlineMatchTag: 'Offline Match',
  openMenu: 'Open match menu',
  menuLabel: 'Menu',
  pauseLabel: 'Pause',
  recentMoves: 'Recent Moves',
  rollDiceBtn: 'Roll Dice',
  rollingDiceBtn: 'Rolling...',
  selectTokenBtn: 'Select Token',
  movingTokenBtn: 'Moving...',
  waitingBtn: 'Waiting...',
  rollValueLabel: 'Roll',
  yourTurn: 'Your Turn',
  botThinking: 'Bot Moving',
  pleaseWait: 'Please Wait',
  rolling: 'Rolling...',
  chooseToken: 'Pick Token',
  moving: 'Moving...',
  waitingStatus: 'Waiting',
  homeProgress: (h, t = 4) => `Home ${h}/${t}`,
  outProgress: (c) => `Out ${c}`,
  cutsProgress: (c) => `Cuts ${c}`,
  finishedRank: (r) => `Finished #${r}`,
  tokenTooltipHome: 'Reached Home',
  tokenTooltipOut: 'On Board',
  tokenTooltipYard: 'In Yard',
  initialPrompt: 'Roll the dice to begin',
  offlineStarted: (c) => `Offline match started · ${c} players`,
  turnPrompt: (n) => `${n}'s turn — roll the dice`,
  rolledMoveOne: (n, v, t) => `${n} rolled ${v} — move token #${t}`,
  rolledMoveSelect: (n, v) => `${n} rolled ${v} — select a token`,
  noMovesMsg: (n, v) => `${n} rolled ${v} — no legal moves`,
  threeSixesMsg: (n) => `Three 6s in a row! ${n}'s turn forfeited`,
  bonusCut: 'Capture bonus!',
  bonusHome: 'Home bonus!',
  bonusSix: 'Rolled a 6!',
  bonusTurnMsg: (reason, n) => `${reason} ${n} rolls again`,
  winMatchMsg: (n) => `${n} wins the match!`,
  tokenMovedMsg: (n, t) => `${n} moved token #${t}`,
  tokenExitedMsg: (n, t) => `${n} brought out token #${t}`,
  tokenHomeMsg: (n, t) => `${n}'s token #${t} reached Home!`,
  tokenCapturedMsg: (n, v) => `${n} captured ${v}'s token!`,
  rollDiceAria: (c) => `Roll dice for ${c}`,
  diceShowsAria: (v) => `Dice shows ${v}`,

  colors: { red: 'Red', green: 'Green', yellow: 'Yellow', blue: 'Blue' },
  genders: { male: 'Male', female: 'Female', other: 'Other', unspecified: '' },

  matchPaused: 'Match Paused',
  rulesRefTitle: 'Classic Ludo Rules Reference',
  rulesList: [
    '1. Roll a 6 to move a token out of your starting yard.',
    '2. Rolling a 6, capturing a rival, or reaching home grants a bonus roll.',
    '3. Rolling three 6s in a row forfeits the third roll.',
    '4. Colored start squares and Star tiles are safe zones where no captures occur.',
    '5. Exact roll required to enter the center Home triangle.',
  ],
  resumeMatch: 'Resume Match',
  restartMatch: 'Restart',
  mainMenu: 'Main Menu',
  matchComplete: 'Match Complete',
  playerWins: (n) => `${n} Wins!`,
  statRolls: (n) => `${n} rolls`,
  statSixes: (n) => `${n} sixes`,
  statCuts: (n) => `${n} cuts`,
  playAgain: 'Play Again',
  changeSetup: 'Change Setup',

  authHostessTitle: 'Namaste! Welcome to Royal Ludo',
  authHostessSub: 'Sign in, customize your profile, and roll the dice with friends!',
  authHeroHeadline: 'Play Ludo with friends and enjoy live voice chat!',
  authHeroSub: 'Sign in with Google or Phone OTP to start playing online and customize your profile.',
  authTabGoogle: 'Google Account',
  authTabPhone: 'Phone (OTP)',
  authGoogleBtn: 'Continue with Google',
  authGoogleBusy: 'Signing in...',
  authOpenFullTab: 'Popup blocked? Open in full browser tab',
  authGoogleFootnote: 'One-click secure login — then set your name, gender, and photo.',
  authPhoneLabel: 'Enter mobile number',
  authSendOtp: 'Send OTP',
  authSendingOtp: 'Sending OTP...',
  authPhoneFootnote: 'Phone OTP requires Phone Sign-in enabled in Firebase. Use Google for instant access.',
  authOtpLabel: 'Enter 6-digit SMS OTP',
  authChangeNumber: 'Change Number',
  authVerifyOtp: 'Verify OTP',
  authVerifyingOtp: 'Verifying...',
  authContinueOffline: 'Back to Lobby (Play Offline Without Login)',
  authOpenNewTabBtn: 'Open in New Tab to Sign In',
  authRedirectBtn: 'Sign In via Redirect',
  authCodePrefix: 'Code',
  authErrInvalidPhone: 'Enter a valid mobile number (e.g. 10 digits).',
  authErrInvalidOtp: 'Enter the 6-digit OTP code.',
  authErrNoPopupResponseIframe: 'Google popup did not respond. Open in a full browser tab using the button below.',
  authErrNoPopupResponse: 'Google popup did not respond. Tap "Sign In via Redirect" below.',
  authErrPopupBlockedIframe: 'Your browser blocked the Google popup inside the preview frame. Open in a full browser tab below.',
  authErrPopupBlocked: 'Your browser blocked the Google popup. Tap "Sign In via Redirect" below.',
  authErrPopupClosed: 'Google sign-in window closed before completing. Try again or open in a new tab.',
  authErrUnauthorizedDomain: (h) => `Domain (${h}) is not in Firebase Authorized Domains.`,
  authErrPhoneNotAllowed: 'Phone OTP login is not enabled in Firebase Console. Please sign in with Google.',
  authErrBillingNotEnabled: 'Phone SMS OTP requires a Firebase Blaze plan. Sign in with Google for instant play.',
  authErrCaptchaFailed: 'Security (reCAPTCHA) check failed. Open in a full browser tab or use Google.',
  authErrBadPhone: 'Invalid phone number — check the country code (e.g. +91) and digits.',
  authErrTooMany: 'Too many attempts. Please wait a bit or sign in with Google.',
  authErrNetwork: 'Network unavailable. Check your internet connection and retry.',
  authErrBadCode: 'Incorrect or expired OTP. Please request a new code.',
  authErrGeneric: 'Unable to sign in right now. Please try again.',

  profileTitle: 'Customize Your Player Profile',
  profileDefaultName: 'Player',
  profileUploadPhoto: 'Upload Photo',
  profileUseEmoji: 'Use Emoji',
  profileNameLabel: 'Display Name (visible to other players)',
  profileNamePlaceholder: 'Enter your name',
  profileGenderLabel: 'Select Gender',
  profileEmojiLabel: 'Choose Avatar Emoji',
  profileSaveBtn: 'Save Profile & Play',
  profileSavingBtn: 'Saving...',
  profileSwitchAccount: 'Switch Account / Sign Out',
  profileErrNameRequired: 'Please enter your name.',
  profileErrPhoto: 'Could not upload photo, please pick another image.',
  profileErrPermission: 'Permission denied saving profile. Please sign in again.',
  profileErrSaveFailed: 'Could not save profile. Check your connection and retry.',

  lobbyTitleWaiting: 'Online Waiting Room',
  lobbyTitlePrivate: 'Play With Friends',
  lobbyTitleQuick: 'Online Matchmaking',
  connecting: 'Connecting...',
  lobbySignInTitle: 'Sign In to Play Online',
  lobbySignInDesc: 'Sign in with Google to create private rooms for friends or join live online tables.',
  lobbySignInBtn: 'Sign In with Google',
  lobbySigningIn: 'Signing in...',
  lobbyPublicRoomTag: 'Public Matchmaking Room',
  lobbyPrivateRoomTag: 'Private Room Code',
  lobbyWaitingCount: (j, m) => `${j}/${m} players joined · Match starts automatically when full`,
  lobbyCodeCopied: 'Code Copied',
  lobbyCopyCode: 'Copy Code',
  lobbyLinkCopied: 'Link Copied',
  lobbySendFriend: 'Invite Friend',
  lobbyJoinedPlayers: 'Joined Players',
  lobbyWaitingPlayer: 'Waiting for player...',
  lobbyRoleHost: 'Host',
  lobbyRoleReady: 'Ready',
  lobbyRoleEmpty: 'Empty',
  lobbyStarting: 'Starting...',
  lobbyStartWithBots: 'Start Match Now',
  lobbyStartNow: 'Start Match',
  lobbySearchingAiCountdown: (s) => `Finding online players... ${s}s`,
  lobbyAiFallbackHint: 'Matching active online players to your table...',
  lobbyAiWaitMore: 'Keep Waiting',
  lobbyAiAutoPaused: 'Auto-matching paused — waiting for friends to join',
  lobbyAiResumeAuto: 'Resume Matching',
  lobbyAiJoinedStartMsg: (names) => `${names} joined — match started!`,
  typingStatus: (name) => `${name} is typing...`,
  onlinePlayerLabel: 'Player',
  tableChatTitle: 'Live Table Chat',
  opponentPlaying: 'Playing...',
  lobbyChatVoice: 'Chat / Voice',
  lobbyLeaveRoom: 'Leave Room',
  lobbySelectPlayers: 'Players',
  lobbyPlayerCountOption: (n) => `${n} Players`,
  lobbySearching: 'Searching...',
  lobbyQuickMatchBtn: 'Quick Match',
  lobbyCreating: 'Creating...',
  lobbyCreatePrivateBtn: 'Create Private Room',
  lobbyJoinByCodeLabel: 'Join with Friend’s Room Code',
  lobbyJoinCodePlaceholder: 'e.g. LUDO-4A2B',
  lobbyJoinBtn: 'Join',
  lobbyOpenMatchesTitle: 'Open Online Tables (Live)',
  lobbyNoOpenMatches: 'Tap "Quick Match" above to get paired with online players right away!',
  lobbyHostMatchTitle: (n) => `${n}'s Table`,
  lobbyTableMeta: (j, m, id) => `${j}/${m} players · ${id}`,
  lobbyErrNeedVerified: 'Please sign in with a verified Google or Phone account to play online.',
  lobbyErrLoadList: 'Could not load live tables.',
  lobbyErrFindMatch: 'Could not find a match, please try again.',
  lobbyErrCreateRoom: 'Could not create room.',
  lobbyErrJoinRoom: 'Could not join room.',
  lobbyErrStartGame: 'Could not start match.',
  lobbyErrPermission: (b) => `${b} (Permission denied — please sign in again).`,
  lobbyErrQuota: 'Daily database quota reached. Please try again tomorrow.',
  lobbyErrOffline: 'Connection looks weak or offline. Please check your internet.',

  chatDrawerTitle: 'Voice & Live Chat',
  chatSignInTitle: 'Chat & Voice Call with Friends',
  chatSignInDesc: 'Sign in with Google to create rooms, send gifts, and talk live with friends.',
  chatSignOut: 'Sign Out',
  chatLounge: 'Lounge',
  chatNewRoom: 'New Room',
  chatRoomPlaceholder: 'Room code (e.g. LUDO-4A2B)',
  chatVoiceTitle: 'Voice Chat',
  chatVoiceEmpty: 'No one in voice call yet',
  chatVoiceCount: (n) => `${n} player(s) in voice call`,
  chatVoiceJoin: 'Join Voice',
  chatVoiceJoining: 'Joining...',
  chatVoiceMuted: 'Muted',
  chatVoiceMicOn: 'Mic On',
  chatVoiceLeave: 'Leave',
  chatYouTag: (n) => `${n} (You)`,
  chatEmptyMessages: 'No messages yet. Say hello to start chatting!',
  chatGiftTag: 'Royal Ludo Gift',
  chatSendGift: 'Send a Gift',
  chatMsgPlaceholder: 'Type a message...',
  chatErrRoomNotFound: 'Room not found.',
  chatErrInvalidCode: 'Enter a valid room code (3-32 letters/numbers/-).',
  chatErrSendMsg: 'Message could not be sent.',
  chatErrSendGift: 'Gift could not be sent.',
  quickChats: ['Good luck!', 'Nice move!', 'Rolled a 6!', 'Your turn!', 'GG!'],
  gifts: {
    crown: { label: 'Crown', caption: 'Sent a Royal Crown' },
    dice: { label: 'Lucky 6', caption: 'Sent a Lucky Six Dice' },
    trophy: { label: 'Trophy', caption: 'Sent a Golden Trophy' },
    flower: { label: 'Rose', caption: 'Sent a Marigold Garland' },
    tea: { label: 'Chai', caption: 'Sent a cup of Masala Chai' },
    clap: { label: 'Bravo', caption: 'Sent a Standing Ovation' },
  },

  offlineBanner: 'Offline Mode — Local Play Ready',
  pwaInstallCompact: 'Install',
  pwaInstallFull: 'Install App',
  pwaTitleIOS: 'Install on iPhone / iPad',
  pwaTitleDefault: 'Install Royal Ludo',
  pwaIOS1: '1. Open this game in Safari (not an embedded preview).',
  pwaIOS2: '2. Tap the Share button in Safari’s toolbar.',
  pwaIOS3: '3. Tap Add to Home Screen, then Add.',
  pwaIframeIntro: 'Browsers block app installation inside preview frames. Open in a browser tab first:',
  pwaIframe1: '1. Click Open in Browser Tab below.',
  pwaIframe2: '2. Then tap Install App or browser menu (⋮) → Install Royal Ludo.',
  pwaBrowser1: '1. Open your browser menu (⋮ in Chrome or Edge).',
  pwaBrowser2: '2. Select Install Royal Ludo or Add to Home Screen.',
  pwaBrowser3: '3. Launch directly from your home screen, even offline.',
  pwaOpenTab: 'Open in Browser Tab',
  pwaCopied: 'Copied',
  pwaCopyLink: 'Copy Link',

  legalTitle: 'Royal Ludo Info',
  legalTabAbout: 'About',
  legalTabPrivacy: 'Privacy',
  legalTabTerms: 'Terms',
  legalAbout1: 'Royal Ludo is a classic 2-to-4 player board game inspired by traditional Pachisi and Ludo rules. Play solo against tactical AI bots or with friends online and locally.',
  legalAbout2: 'Features include a 52-square outer track, safe star zones, capture bonuses, three-sixes rule, procedural sound effects, and voice chat.',
  legalPrivacy1: 'Data Storage: Offline matches run locally in your browser. Online rooms, profiles, and chat use Firebase securely.',
  legalPrivacy2: 'Local Preferences: Sound, music, and language choices are saved locally in your browser storage.',
  legalPrivacy3: 'Advertising: On public web hosts with ads enabled, ad partners may use cookies under their privacy policies.',
  legalTerms1: 'Free Entertainment Only: Royal Ludo is strictly for casual entertainment. No real-money betting or gambling is supported.',
  legalTerms2: 'Fair Play: Dice rolls and bot decisions are generated fairly in real time during play.',

  errorTitle: 'Connection Interrupted',
  errorDesc: 'Unable to sync right now. Please try again.',
  errorRetry: 'Retry',
};

const hinglish: TranslationPack = {
  ...en,
  appName: 'Royal Ludo',
  loadingApp: 'Royal Ludo load ho raha hai...',
  changeLanguage: 'Bhasha',
  chooseLanguageTitle: 'Apni Bhasha Chunein',
  chooseLanguageSub: 'Game ke saare buttons aur messages aapki pasand ki bhasha me dikhenge',
  languageChangedNote: 'Aap kabhi bhi bhasha badal sakte hain',
  close: 'Band Karein',

  profile: 'Profile',
  login: 'Login Karein',
  profileSet: 'Profile Set',
  addNamePhoto: 'Naam aur Photo Lagayein',
  tapForOnline: 'Online ke liye Tap Karein',
  musicOnAria: 'Music band karein',
  musicOffAria: 'Music chalu karein',
  soundOnAria: 'Awaz band karein',
  soundOffAria: 'Awaz chalu karein',
  openChatAria: 'Voice aur Live Chat kholein',
  chatLabel: 'Chat',
  voiceLabel: 'Voice',
  voiceLiveLabel: (c) => `Voice (${c})`,

  welcomeTitle: 'Namaste! Royal Ludo me aapka swagat hai',
  welcomeSignedIn: 'Online khelein, doston ko room code bhejein aur voice chat ka maza lein!',
  welcomeSignedOut: 'Neeche se apna pasandida mode chunein ya profile ke liye login karein!',
  modeOnlineSub: 'Online Matching',
  modeFriendsSub: 'Private Room Code',
  modeComputerSub: 'Offline Bot Match',
  modePassPlaySub: 'Ek Phone Par 2–4 Dost',
  voiceChatBtn: 'Voice Chat',
  inviteFriendsBtn: 'Dost Bulayein',
  linkCopied: 'Link Copy!',
  rulesHelpBtn: 'Rules / Help',

  navProfile: 'Profile',
  navFriendsRoom: 'Friends Room',
  navHome: 'Home',
  navOnline: 'Online',
  navRules: 'Rules',

  computerSheetTitle: 'Computer (Bot) ke saath Khelein',
  bot1v1Title: '1 vs 1 Bot',
  bot1v1Sub: 'Fast Match · 2 Players',
  bot1v3Title: '1 vs 3 Bots',
  bot1v3Sub: 'Classic 4-Player Board',
  playBtn: 'Khelein',
  passPlaySheetTitle: 'Pass & Play (Local Players)',
  pp2p: '2 Dost (Aamne-Saamne)',
  pp4p: '4 Dost (Full Board)',
  seatHuman: 'Insaan',
  seatBot: 'Bot',
  seatOff: 'Band',
  startGameBtn: 'Game Shuru Karein',

  offlineMatchTag: 'Offline Match',
  recentMoves: 'Haal ki Chaalein',
  rollDiceBtn: 'Dice Ghumayein',
  rollingDiceBtn: 'Ghum raha...',
  selectTokenBtn: 'Goti Chunein',
  movingTokenBtn: 'Chal rahi...',
  waitingBtn: 'Intezaar...',
  yourTurn: 'Aapki Baari',
  botThinking: 'Bot Chal Raha Hai',
  pleaseWait: 'Intezaar Karein',
  rolling: 'Dice Ghum Raha...',
  chooseToken: 'Goti Chunein',
  moving: 'Chal Rahi Hai',
  waitingStatus: 'Waiting',
  homeProgress: (h, t = 4) => `Ghar ${h}/${t}`,
  outProgress: (c) => `Bahar ${c}`,
  cutsProgress: (c) => `Kaate ${c}`,
  initialPrompt: 'Dice ghumakar game shuru karein',
  offlineStarted: (c) => `Offline match shuru · ${c} players`,
  turnPrompt: (n) => `${n} ki baari — dice ghumayein`,
  rolledMoveOne: (n, v, t) => `${n} ka ${v} aaya — goti #${t} chalein`,
  rolledMoveSelect: (n, v) => `${n} ka ${v} aaya — goti chunein`,
  noMovesMsg: (n, v) => `${n} ka ${v} aaya — koi chaal nahi`,
  threeSixesMsg: (n) => `Lagatar teen 6! ${n} ki baari cancel`,
  bonusCut: 'Kaatne ka bonus!',
  bonusHome: 'Home bonus!',
  bonusSix: '6 aaya!',
  bonusTurnMsg: (r, n) => `${r} ${n} phir khelenge`,
  winMatchMsg: (n) => `${n} match jeet gaye!`,
  tokenMovedMsg: (n, t) => `${n} ne goti #${t} chali`,
  tokenExitedMsg: (n, t) => `${n} ne goti #${t} bahar nikali`,
  tokenHomeMsg: (n, t) => `${n} ki goti #${t} ghar pahunchi!`,
  tokenCapturedMsg: (n, v) => `${n} ne ${v} ki goti kaati!`,

  colors: { red: 'Laal', green: 'Hara', yellow: 'Peela', blue: 'Neela' },
  genders: { male: 'Male', female: 'Female', other: 'Other', unspecified: '' },

  matchPaused: 'Match Ruka Hua Hai',
  rulesRefTitle: 'Classic Ludo Rules',
  rulesList: [
    '1. Base se goti bahar nikalne ke liye dice par 6 aana zaroori hai.',
    '2. 6 aane, kisi ki goti kaatne ya ghar pahunchne par bonus turn milta hai.',
    '3. Lagatar teen baar 6 aane par teesri baari cancel ho jaati hai.',
    '4. Rangin start boxes aur Star wale boxes safe hain — wahan goti nahi kat-ti.',
    '5. Beech ke Home triangle me jaane ke liye exact number aana zaroori hai.',
  ],
  resumeMatch: 'Game Jaari Rakhein',
  restartMatch: 'Phir Se Shuru',
  mainMenu: 'Main Lobby',
  matchComplete: 'Match Complete',
  playerWins: (n) => `${n} Jeet Gaye!`,
  playAgain: 'Phir Khelein',
  changeSetup: 'Lobby Me Jaayein',

  authHostessTitle: 'Namaste! Aaiye Khelein Royal Ludo',
  authHostessSub: 'Login karein, profile set karein aur doston ke saath dice ghumayein!',
  authHeroHeadline: 'Apne doston ke saath khelo Ludo aur enjoy karo voice chat!',
  authHeroSub: 'Online khelne aur apni profile banane ke liye Google ya Phone OTP se login karein.',
  authContinueOffline: 'Lobby Me Wapas Jaayein (Bina Login Offline Khelein)',
  profileTitle: 'Apni Player Profile Banayein',
  profileUploadPhoto: 'Photo Lagayein',
  profileUseEmoji: 'Emoji Chunein',
  profileNameLabel: 'Aapka Naam (jo sabko dikhega)',
  profileNamePlaceholder: 'Apna naam likhein',
  profileGenderLabel: 'Gender Chunein',
  profileEmojiLabel: 'Pasandida Emoji Chunein',
  profileSaveBtn: 'Profile Save Karein & Khelein',
  profileSwitchAccount: 'Account Badlein (Logout)',

  lobbyQuickMatchBtn: 'Turant Match Khojein',
  lobbyCreatePrivateBtn: 'Private Room Banayein',
  lobbyJoinByCodeLabel: 'Dost ke Room Code se Judein',
  lobbyJoinBtn: 'Judein',
  lobbyLeaveRoom: 'Room Chhodein',
  lobbyStartWithBots: 'Turant Match Shuru Karein',
  lobbyStartNow: 'Game Shuru Karein',
  lobbySearchingAiCountdown: (s) => `Online players dhoondh rahe hain... ${s}s`,
  lobbyAiFallbackHint: 'Aapke table ke liye online players connect ho rahe hain...',
  lobbyAiWaitMore: 'Aur Intezaar Karein',
  lobbyAiAutoPaused: 'Auto matching ruki hai — doston ka intezaar jaari hai',
  lobbyAiResumeAuto: 'Auto Matching Chalu Karein',
  lobbyAiJoinedStartMsg: (names) => `${names} jud gaye — match shuru!`,
  typingStatus: (name) => `${name} typing...`,
  onlinePlayerLabel: 'Player',
  tableChatTitle: 'Live Table Chat',
  opponentPlaying: 'Khel rahe hain...',

  chatDrawerTitle: 'Voice & Live Chat',
  chatMsgPlaceholder: 'Message likhein...',
  quickChats: ['Good luck!', 'Badhiya chaal!', '6 aaya!', 'Aapki baari!', 'Shabash!'],
  offlineBanner: 'Offline Mode — Local Game Taiyaar Hai',
};

const mr: TranslationPack = {
  ...hi,
  loadingApp: 'रॉयल लुडो लोड होत आहे...',
  changeLanguage: 'भाषा',
  chooseLanguageTitle: 'तुमची भाषा निवडा',
  chooseLanguageSub: 'खेळातील सर्व बटणे आणि संदेश तुमच्या निवडलेल्या भाषेत दिसतील',
  languageChangedNote: 'तुम्ही कधीही भाषा बदलू शकता',
  close: 'बंद करा',

  profile: 'प्रोफाइल',
  login: 'लॉगिन करा',
  profileSet: 'प्रोफाइल तयार',
  addNamePhoto: 'नाव व फोटो लावा',
  tapForOnline: 'ऑनलाइनसाठी टॅप करा',
  welcomeTitle: 'नमस्कार! रॉयल लुडोमध्ये तुमचे स्वागत आहे',
  welcomeSignedIn: 'ऑनलाइन खेळा, मित्रांना रूम कोड पाठवा आणि व्हॉइस चॅटचा आनंद घ्या!',
  welcomeSignedOut: 'खालील गेम मोड निवडा किंवा प्रोफाइलसाठी लॉगिन करा!',
  modeOnlineSub: 'ऑनलाइन मॅचिंग',
  modeFriendsSub: 'खाजगी रूम कोड',
  modeComputerSub: 'ऑफलाइन बॉट सामना',
  modePassPlaySub: 'एका फोनवर २–४ मित्र',
  voiceChatBtn: 'व्हॉइस चॅट',
  inviteFriendsBtn: 'मित्रांना बोलवा',
  linkCopied: 'लिंक कॉपी!',
  rulesHelpBtn: 'नियम / मदत',

  navProfile: 'प्रोफाइल',
  navFriendsRoom: 'मित्र रूम',
  navHome: 'होम',
  navOnline: 'ऑनलाइन',
  navRules: 'नियम',

  computerSheetTitle: 'संगणक (बॉट) सोबत खेळा',
  bot1v1Title: '१ विरुद्ध १ बॉट',
  bot1v1Sub: 'जलद सामना · २ खेळाडू',
  bot1v3Title: '१ विरुद्ध ३ बॉट',
  bot1v3Sub: 'क्लासिक ४ खेळाडू बोर्ड',
  playBtn: 'खेळा',
  passPlaySheetTitle: 'Pass & Play (लोकल खेळाडू)',
  pp2p: '२ मित्र (समोरासमोर)',
  pp4p: '४ मित्र (पूर्ण बोर्ड)',
  seatHuman: 'मानव',
  seatBot: 'बॉट',
  seatOff: 'बंद',
  startGameBtn: 'खेळ सुरू करा',

  recentMoves: 'अलीकडील चाली',
  rollDiceBtn: 'फासा टाका',
  rollingDiceBtn: 'फिरत आहे...',
  selectTokenBtn: 'सोंगटी निवडा',
  movingTokenBtn: 'चालत आहे...',
  waitingBtn: 'प्रतीक्षा...',
  yourTurn: 'तुमची पाळी',
  botThinking: 'बॉट खेळत आहे',
  pleaseWait: 'थांबा',
  rolling: 'फासा फिरत आहे...',
  chooseToken: 'सोंगटी निवडा',
  moving: 'चालत आहे',
  waitingStatus: 'प्रतीक्षा',
  homeProgress: (h, t = 4) => `घर ${h}/${t}`,
  outProgress: (c) => `बाहेर ${c}`,
  cutsProgress: (c) => `कापले ${c}`,
  initialPrompt: 'फासा टाकून खेळ सुरू करा',
  offlineStarted: (c) => `ऑफलाइन सामना सुरू · ${c} खेळाडू`,
  turnPrompt: (n) => `${n} ची पाळी — फासा टाका`,
  rolledMoveOne: (n, v, t) => `${n} ला ${v} आले — सोंगटी #${t} चला`,
  rolledMoveSelect: (n, v) => `${n} ला ${v} आले — सोंगटी निवडा`,
  noMovesMsg: (n, v) => `${n} ला ${v} आले — चाल नाही`,
  threeSixesMsg: (n) => `सलग तीन ६! ${n} ची पाळी रद्द`,
  bonusCut: 'कापण्याचा बोनस!',
  bonusHome: 'होम बोनस!',
  bonusSix: '६ आले!',
  bonusTurnMsg: (r, n) => `${r} ${n} पुन्हा खेळतील`,
  winMatchMsg: (n) => `${n} सामना जिंकले!`,
  tokenMovedMsg: (n, t) => `${n} ने सोंगटी #${t} चालली`,
  tokenExitedMsg: (n, t) => `${n} ने सोंगटी #${t} बाहेर काढली`,
  tokenHomeMsg: (n, t) => `${n} ची सोंगटी #${t} घरी पोहोचली!`,
  tokenCapturedMsg: (n, v) => `${n} ने ${v} ची सोंगटी कापली!`,

  colors: { red: 'लाल', green: 'हिरवा', yellow: 'पिवळा', blue: 'निळा' },
  genders: { male: 'पुरुष', female: 'महिला', other: 'इतर', unspecified: '' },

  matchPaused: 'सामना थांबवला आहे',
  resumeMatch: 'खेळ सुरू ठेवा',
  restartMatch: 'पुन्हा सुरू करा',
  mainMenu: 'मुख्य लॉबी',
  matchComplete: 'सामना पूर्ण',
  playerWins: (n) => `${n} विजयी!`,
  playAgain: 'पुन्हा खेळा',
  changeSetup: 'लॉबीमध्ये जा',
  lobbyStartWithBots: 'आत्ता सामना सुरू करा',
  lobbySearchingAiCountdown: (s) => `ऑनलाइन खेळाडू शोधत आहे... ${s}s`,
  lobbyAiFallbackHint: 'तुमच्या टेबलसाठी ऑनलाइन खेळाडू जोडले जात आहेत...',
  lobbyAiWaitMore: 'अजून प्रतीक्षा करा',
  lobbyAiAutoPaused: 'ऑटो मॅचिंग थांबवले आहे — मित्रांची प्रतीक्षा सुरू आहे',
  lobbyAiResumeAuto: 'ऑटो मॅचिंग सुरू करा',
  lobbyAiJoinedStartMsg: (names) => `${names} सामील झाले — सामना सुरू!`,
  typingStatus: (name) => `${name} टाइप करत आहे...`,
  onlinePlayerLabel: 'खेळाडू',
  tableChatTitle: 'लाइव्ह टेबल चॅट',
  opponentPlaying: 'खेळत आहेत...',
  quickChats: ['शुभेच्छा!', 'छान चाल!', '६ आले!', 'तुमची पाळी!', 'शाब्बास!'],
  offlineBanner: 'ऑफलाइन मोड — स्थानिक खेळ तयार आहे',
};

const bn: TranslationPack = {
  ...en,
  appName: 'রয়্যাল লুডো',
  loadingApp: 'রয়্যাল লুডো লোড হচ্ছে...',
  changeLanguage: 'ভাষা',
  chooseLanguageTitle: 'আপনার ভাষা বেছে নিন',
  chooseLanguageSub: 'গেমের সব বোতাম ও বার্তা আপনার নির্বাচিত ভাষায় দেখাবে',
  languageChangedNote: 'আপনি যেকোনো সময় ভাষা পরিবর্তন করতে পারেন',
  close: 'বন্ধ করুন',

  profile: 'প্রোফাইল',
  login: 'লগইন করুন',
  profileSet: 'প্রোফাইল তৈরি',
  addNamePhoto: 'নাম ও ছবি দিন',
  tapForOnline: 'অনলাইনের জন্য ট্যাপ করুন',
  chatLabel: 'চ্যাট',
  voiceLabel: 'ভয়েস',
  voiceLiveLabel: (c) => `ভয়েস (${c})`,

  welcomeTitle: 'নমস্কার! রয়্যাল লুডোতে স্বাগতম',
  welcomeSignedIn: 'অনলাইনে খেলুন, বন্ধুদের রুম কোড পাঠান আর ভয়েস চ্যাট উপভোগ করুন!',
  welcomeSignedOut: 'নিচে থেকে আপনার পছন্দের মোড বেছে নিন বা প্রোফাইলের জন্য লগইন করুন!',
  modeOnlineSub: 'অনলাইন ম্যাচিং',
  modeFriendsSub: 'প্রাইভেট রুম কোড',
  modeComputerSub: 'অফলাইন বট ম্যাচ',
  modePassPlaySub: 'এক ফোনে ২–৪ বন্ধু',
  voiceChatBtn: 'ভয়েস চ্যাট',
  inviteFriendsBtn: 'বন্ধু ডাকুন',
  linkCopied: 'লিঙ্ক কপি!',
  rulesHelpBtn: 'নিয়ম / সাহায্য',

  navProfile: 'প্রোফাইল',
  navFriendsRoom: 'বন্ধু রুম',
  navHome: 'হোম',
  navOnline: 'অনলাইন',
  navRules: 'নিয়ম',

  computerSheetTitle: 'কম্পিউটার (বট)-এর সাথে খেলুন',
  bot1v1Title: '১ বনাম ১ বট',
  bot1v1Sub: 'দ্রুত ম্যাচ · ২ জন',
  bot1v3Title: '১ বনাম ৩ বট',
  bot1v3Sub: 'ক্লাসিক ৪ জনের বোর্ড',
  playBtn: 'খেলুন',
  passPlaySheetTitle: 'Pass & Play (লোকাল প্লেয়ার)',
  pp2p: '২ বন্ধু (মুখোমুখি)',
  pp4p: '৪ বন্ধু (সম্পূর্ণ বোর্ড)',
  seatHuman: 'মানুষ',
  seatBot: 'বট',
  seatOff: 'বন্ধ',
  startGameBtn: 'খেলা শুরু করুন',

  offlineMatchTag: 'অফলাইন ম্যাচ',
  recentMoves: 'সাম্প্রতিক চাল',
  rollDiceBtn: 'ছক্কা চালুন',
  rollingDiceBtn: 'ঘুরছে...',
  selectTokenBtn: 'গুটি বাছুন',
  movingTokenBtn: 'চলছে...',
  waitingBtn: 'অপেক্ষা...',
  yourTurn: 'আপনার পালা',
  botThinking: 'বট খেলছে',
  pleaseWait: 'অপেক্ষা করুন',
  rolling: 'ছক্কা ঘুরছে...',
  chooseToken: 'গুটি বাছুন',
  moving: 'চলছে...',
  waitingStatus: 'অপেক্ষা',
  homeProgress: (h, t = 4) => `ঘর ${h}/${t}`,
  outProgress: (c) => `বাইরে ${c}`,
  cutsProgress: (c) => `কাটা ${c}`,
  initialPrompt: 'ছক্কা চেলে খেলা শুরু করুন',
  offlineStarted: (c) => `অফলাইন ম্যাচ শুরু · ${c} জন`,
  turnPrompt: (n) => `${n}-এর পালা — ছক্কা চালুন`,
  rolledMoveOne: (n, v, t) => `${n}-এর ${v} পড়েছে — গুটি #${t} চালুন`,
  rolledMoveSelect: (n, v) => `${n}-এর ${v} পড়েছে — গুটি বাছুন`,
  noMovesMsg: (n, v) => `${n}-এর ${v} পড়েছে — কোনো চাল নেই`,
  threeSixesMsg: (n) => `টানা তিনটি ৬! ${n}-এর পালা বাতিল`,
  bonusCut: 'কাটার বোনাস!',
  bonusHome: 'হোম বোনাস!',
  bonusSix: '৬ পড়েছে!',
  bonusTurnMsg: (r, n) => `${r} ${n} আবার চালবেন`,
  winMatchMsg: (n) => `${n} ম্যাচ জিতেছেন!`,
  tokenMovedMsg: (n, t) => `${n} গুটি #${t} চেলেছেন`,
  tokenExitedMsg: (n, t) => `${n} গুটি #${t} বের করেছেন`,
  tokenHomeMsg: (n, t) => `${n}-এর গুটি #${t} ঘরে পৌঁছেছে!`,
  tokenCapturedMsg: (n, v) => `${n} ${v}-এর গুটি কেটেছেন!`,

  colors: { red: 'লাল', green: 'সবুজ', yellow: 'হলুদ', blue: 'নীল' },
  genders: { male: 'পুরুষ', female: 'মহিলা', other: 'অন্যান্য', unspecified: '' },

  matchPaused: 'ম্যাচ বিরতিতে',
  resumeMatch: 'খেলা চালিয়ে যান',
  restartMatch: 'আবার শুরু করুন',
  mainMenu: 'মূল লবি',
  matchComplete: 'ম্যাচ সম্পন্ন',
  playerWins: (n) => `${n} জিতেছেন!`,
  playAgain: 'আবার খেলুন',
  changeSetup: 'লবিতে যান',
  lobbyStartWithBots: 'এখনই ম্যাচ শুরু করুন',
  lobbySearchingAiCountdown: (s) => `অনলাইন খেলোয়াড় খোঁজা হচ্ছে... ${s}s`,
  lobbyAiFallbackHint: 'আপনার টেবিলে অনলাইন খেলোয়াড় যুক্ত হচ্ছে...',
  lobbyAiWaitMore: 'আরও অপেক্ষা করুন',
  lobbyAiAutoPaused: 'অটো ম্যাচিং বিরতিতে — বন্ধুদের অপেক্ষা চলছে',
  lobbyAiResumeAuto: 'অটো ম্যাচিং চালু করুন',
  lobbyAiJoinedStartMsg: (names) => `${names} যুক্ত হয়েছেন — খেলা শুরু!`,
  typingStatus: (name) => `${name} টাইপ করছেন...`,
  onlinePlayerLabel: 'খেলোয়াড়',
  tableChatTitle: 'লাইভ টেবিল চ্যাট',
  opponentPlaying: 'খেলছেন...',
  quickChats: ['শুভকামনা!', 'দারুণ চাল!', '৬ পড়েছে!', 'আপনার পালা!', 'বাহ!'],
  offlineBanner: 'অফলাইন মোড — লোকাল খেলা প্রস্তুত',
};

const ta: TranslationPack = {
  ...en,
  appName: 'ராயல் லுடோ',
  loadingApp: 'ராயல் லுடோ ஏற்றப்படுகிறது...',
  changeLanguage: 'மொழி',
  chooseLanguageTitle: 'உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்',
  chooseLanguageSub: 'விளையாட்டின் அனைத்து பொத்தான்களும் செய்திகளும் உங்கள் மொழியில் தோன்றும்',
  languageChangedNote: 'எப்போது வேண்டுமானாலும் மொழியை மாற்றலாம்',
  close: 'மூடு',

  profile: 'சுயவிவரம்',
  login: 'உள்நுழைக',
  profileSet: 'சுயவிவரம் தயார்',
  addNamePhoto: 'பெயர் & படம் சேர்க்க',
  tapForOnline: 'ஆன்லைனுக்கு தட்டவும்',
  chatLabel: 'அரட்டை',
  voiceLabel: 'குரல்',
  voiceLiveLabel: (c) => `குரல் (${c})`,

  welcomeTitle: 'வணக்கம்! ராயல் லுடோவிற்கு நல்வரவு',
  welcomeSignedIn: 'ஆன்லைனில் விளையாடுங்கள், நண்பர்களுக்கு அறை குறியீட்டைப் பகிருங்கள்!',
  welcomeSignedOut: 'கீழே உள்ள விளையாட்டு முறையைத் தேர்ந்தெடுக்கவும் அல்லது உள்நுழையவும்!',
  modeOnlineSub: 'ஆன்லைன் போட்டி',
  modeFriendsSub: 'தனிப்பட்ட அறை குறியீடு',
  modeComputerSub: 'ஆஃப்லைன் பாட் ஆட்டம்',
  modePassPlaySub: 'ஒரு போனில் 2–4 நண்பர்கள்',
  voiceChatBtn: 'குரல் அரட்டை',
  inviteFriendsBtn: 'நண்பர்களை அழை',
  linkCopied: 'நகலெடுக்கப்பட்டது!',
  rulesHelpBtn: 'விதிகள் / உதவி',

  navProfile: 'சுயவிவரம்',
  navFriendsRoom: 'நண்பர் அறை',
  navHome: 'முகப்பு',
  navOnline: 'ஆன்லைன்',
  navRules: 'விதிகள்',

  computerSheetTitle: 'கணினியுடன் (பாட்) விளையாடு',
  bot1v1Title: '1 vs 1 பாட்',
  bot1v1Sub: 'வேகமான போட்டி · 2 வீரர்கள்',
  bot1v3Title: '1 vs 3 பாட்கள்',
  bot1v3Sub: 'கிளாசிக் 4 வீரர் பலகை',
  playBtn: 'விளையாடு',
  passPlaySheetTitle: 'Pass & Play (உள்ளூர் வீரர்கள்)',
  pp2p: '2 நண்பர்கள்',
  pp4p: '4 நண்பர்கள்',
  seatHuman: 'மனிதர்',
  seatBot: 'பாட்',
  seatOff: 'முடக்கு',
  startGameBtn: 'ஆட்டத்தைத் தொடங்கு',

  offlineMatchTag: 'ஆஃப்லைன் ஆட்டம்',
  recentMoves: 'சமீபத்திய நகர்வுகள்',
  rollDiceBtn: 'பகடை உருட்டு',
  rollingDiceBtn: 'உருளுகிறது...',
  selectTokenBtn: 'காயைத் தேர்ந்தெடு',
  movingTokenBtn: 'நகர்கிறது...',
  waitingBtn: 'காத்திருப்பு...',
  yourTurn: 'உங்கள் முறை',
  botThinking: 'பாட் நகர்த்துகிறது',
  pleaseWait: 'காத்திருக்கவும்',
  rolling: 'உருளுகிறது...',
  chooseToken: 'காய் தேர்ந்தெடு',
  moving: 'நகர்கிறது',
  waitingStatus: 'காத்திருப்பு',
  homeProgress: (h, t = 4) => `வீடு ${h}/${t}`,
  outProgress: (c) => `வெளியே ${c}`,
  cutsProgress: (c) => `வெட்டு ${c}`,
  initialPrompt: 'தொடங்க பகடை உருட்டவும்',
  offlineStarted: (c) => `ஆஃப்லைன் ஆட்டம் தொடங்கியது · ${c} வீரர்கள்`,
  turnPrompt: (n) => `${n} முறை — பகடை உருட்டவும்`,
  rolledMoveOne: (n, v, t) => `${n}க்கு ${v} வந்தது — காய் #${t} நகர்த்தவும்`,
  rolledMoveSelect: (n, v) => `${n}க்கு ${v} வந்தது — காயைத் தேர்ந்தெடுக்கவும்`,
  noMovesMsg: (n, v) => `${n}க்கு ${v} வந்தது — நகர்வு இல்லை`,
  threeSixesMsg: (n) => `தொடர்ந்து மூன்று 6! ${n} முறை ரத்து`,
  bonusCut: 'வெட்டு போனஸ்!',
  bonusHome: 'வீடு போனஸ்!',
  bonusSix: '6 வந்தது!',
  bonusTurnMsg: (r, n) => `${r} ${n} மீண்டும் உருட்டுவார்`,
  winMatchMsg: (n) => `${n} வெற்றி பெற்றார்!`,

  colors: { red: 'சிவப்பு', green: 'பச்சை', yellow: 'மஞ்சள்', blue: 'நீலம்' },
  genders: { male: 'ஆண்', female: 'பெண்', other: 'மற்றவை', unspecified: '' },

  matchPaused: 'ஆட்டம் இடைநிறுத்தப்பட்டது',
  resumeMatch: 'தொடரவும்',
  restartMatch: 'மீண்டும் தொடங்கு',
  mainMenu: 'முகப்பு',
  matchComplete: 'ஆட்டம் முடிந்தது',
  playerWins: (n) => `${n} வெற்றி!`,
  playAgain: 'மீண்டும் விளையாடு',
  changeSetup: 'அமைப்பை மாற்று',
  lobbyStartWithBots: 'இப்போது ஆட்டத்தைத் தொடங்கு',
  lobbySearchingAiCountdown: (s) => `ஆன்லைன் வீரர்களைத் தேடுகிறது... ${s}s`,
  lobbyAiFallbackHint: 'உங்கள் மேசைக்கு ஆன்லைன் வீரர்கள் இணைகிறார்கள்...',
  lobbyAiWaitMore: 'மேலும் காத்திரு',
  lobbyAiAutoPaused: 'தானியங்கி இணைப்பு நிறுத்தப்பட்டது — நண்பர்களுக்காக காத்திருக்கிறது',
  lobbyAiResumeAuto: 'தானியங்கி இணைப்பை இயக்கு',
  lobbyAiJoinedStartMsg: (names) => `${names} இணைந்தார் — ஆட்டம் தொடங்கியது!`,
  typingStatus: (name) => `${name} தட்டச்சு செய்கிறார்...`,
  onlinePlayerLabel: 'வீரர்',
  tableChatTitle: 'நேரடி மேசை அரட்டை',
  opponentPlaying: 'விளையாடுகிறார்...',
  quickChats: ['வாழ்த்துகள்!', 'சிறந்த நகர்வு!', '6 வந்தது!', 'உங்கள் முறை!', 'அருமை!'],
  offlineBanner: 'ஆஃப்லைன் பயன்முறை — உள்ளூர் ஆட்டம் தயார்',
};

const te: TranslationPack = {
  ...en,
  appName: 'రాయల్ లూడో',
  loadingApp: 'రాయల్ లూడో లోడ్ అవుతోంది...',
  changeLanguage: 'భాష',
  chooseLanguageTitle: 'మీ భాషను ఎంచుకోండి',
  chooseLanguageSub: 'ఆటలోని అన్ని బటన్లు మరియు సందేశాలు మీ భాషలో కనిపిస్తాయి',
  languageChangedNote: 'మీరు ఎప్పుడైనా భాషను మార్చుకోవచ్చు',
  close: 'మూసివేయి',

  profile: 'ప్రొఫైల్',
  login: 'లాగిన్',
  profileSet: 'ప్రొఫైల్ సిద్ధం',
  addNamePhoto: 'పేరు & ఫోటో పెట్టండి',
  tapForOnline: 'ఆన్‌లైన్ కోసం నొక్కండి',
  chatLabel: 'చాట్',
  voiceLabel: 'వాయిస్',
  voiceLiveLabel: (c) => `వాయిస్ (${c})`,

  welcomeTitle: 'నమస్తే! రాయల్ లూడోకు స్వాగతం',
  welcomeSignedIn: 'ఆన్‌లైన్‌లో ఆడండి, స్నేహితులకు రూమ్ కోడ్ పంపండి!',
  welcomeSignedOut: 'కింది ఆట మోడ్‌ను ఎంచుకోండి లేదా ప్రొఫైల్ కోసం లాగిన్ అవ్వండి!',
  modeOnlineSub: 'ఆన్‌లైన్ మ్యాచింగ్',
  modeFriendsSub: 'ప్రైవేట్ రూమ్ కోడ్',
  modeComputerSub: 'ఆఫ్‌లైన్ బాట్ మ్యాచ్',
  modePassPlaySub: 'ఒకే ఫోన్‌లో 2–4 స్నేహితులు',
  voiceChatBtn: 'వాయిస్ చాట్',
  inviteFriendsBtn: 'ఆహ్వానించండి',
  linkCopied: 'కాపీ అయింది!',
  rulesHelpBtn: 'నియమాలు',

  navProfile: 'ప్రొఫైల్',
  navFriendsRoom: 'స్నేహితులు',
  navHome: 'హోమ్',
  navOnline: 'ఆన్‌లైన్',
  navRules: 'నియమాలు',

  computerSheetTitle: 'కంప్యూటర్ (బాట్) తో ఆడండి',
  bot1v1Title: '1 vs 1 బాట్',
  bot1v1Sub: 'వేగవంతమైన మ్యాచ్ · 2 ఆటగాళ్లు',
  bot1v3Title: '1 vs 3 బాట్లు',
  bot1v3Sub: 'క్లాసిక్ 4 ఆటగాళ్ల బోర్డ్',
  playBtn: 'ఆడండి',
  passPlaySheetTitle: 'Pass & Play (స్థానిక ఆటగాళ్లు)',
  pp2p: '2 స్నేహితులు',
  pp4p: '4 స్నేహితులు',
  seatHuman: 'మనిషి',
  seatBot: 'బాట్',
  seatOff: 'ఆఫ్',
  startGameBtn: 'ఆట ప్రారంభించండి',

  offlineMatchTag: 'ఆఫ్‌లైన్ మ్యాచ్',
  recentMoves: 'ఇటీవలి కదలికలు',
  rollDiceBtn: 'పాచిక వేయండి',
  rollingDiceBtn: 'తిరుగుతోంది...',
  selectTokenBtn: 'కాయ ఎంచుకోండి',
  movingTokenBtn: 'కదులుతోంది...',
  waitingBtn: 'వేచి ఉండండి...',
  yourTurn: 'మీ వంతు',
  botThinking: 'బాట్ ఆడుతోంది',
  pleaseWait: 'వేచి ఉండండి',
  rolling: 'తిరుగుతోంది...',
  chooseToken: 'కాయ ఎంచుకోండి',
  moving: 'కదులుతోంది',
  waitingStatus: 'వేచి ఉంది',
  homeProgress: (h, t = 4) => `ఇల్లు ${h}/${t}`,
  outProgress: (c) => `బయట ${c}`,
  cutsProgress: (c) => `కోతలు ${c}`,
  initialPrompt: 'ప్రారంభించడానికి పాచిక వేయండి',
  offlineStarted: (c) => `ఆఫ్‌లైన్ మ్యాచ్ ప్రారంభమైంది · ${c} ఆటగాళ్లు`,
  turnPrompt: (n) => `${n} వంతు — పాచిక వేయండి`,
  rolledMoveOne: (n, v, t) => `${n}కు ${v} వచ్చింది — కాయ #${t} కదపండి`,
  rolledMoveSelect: (n, v) => `${n}కు ${v} వచ్చింది — కాయను ఎంచుకోండి`,
  noMovesMsg: (n, v) => `${n}కు ${v} వచ్చింది — కదలిక లేదు`,
  threeSixesMsg: (n) => `వరుసగా మూడు 6లు! ${n} వంతు రద్దు`,
  bonusCut: 'కట్ బోనస్!',
  bonusHome: 'హోమ్ బోనస్!',
  bonusSix: '6 వచ్చింది!',
  bonusTurnMsg: (r, n) => `${r} ${n} మళ్ళీ ఆడతారు`,
  winMatchMsg: (n) => `${n} గెలిచారు!`,

  colors: { red: 'ఎరుపు', green: 'ఆకుపచ్చ', yellow: 'పసుపు', blue: 'నీలం' },
  genders: { male: 'పురుషుడు', female: 'స్త్రీ', other: 'ఇతరులు', unspecified: '' },

  matchPaused: 'మ్యాచ్ ఆగింది',
  resumeMatch: 'కొనసాగించండి',
  restartMatch: 'మళ్ళీ ప్రారంభించండి',
  mainMenu: 'మెయిన్ మెనూ',
  matchComplete: 'మ్యాచ్ పూర్తయింది',
  playerWins: (n) => `${n} విజయం!`,
  playAgain: 'మళ్ళీ ఆడండి',
  changeSetup: 'లాబీకి వెళ్ళండి',
  lobbyStartWithBots: 'ఇప్పుడే మ్యాచ్ ప్రారంభించండి',
  lobbySearchingAiCountdown: (s) => `ఆన్‌లైన్ ఆటగాళ్ల కోసం వెతుకుతోంది... ${s}s`,
  lobbyAiFallbackHint: 'మీ టేబుల్‌కు ఆన్‌లైన్ ఆటగాళ్లు కనెక్ట్ అవుతున్నారు...',
  lobbyAiWaitMore: 'మరింత వేచి ఉండండి',
  lobbyAiAutoPaused: 'ఆటో మ్యాచింగ్ ఆగింది — స్నేహితుల కోసం వేచి ఉంది',
  lobbyAiResumeAuto: 'ఆటో మ్యాచింగ్ ప్రారంభించండి',
  lobbyAiJoinedStartMsg: (names) => `${names} చేరారు — మ్యాచ్ ప్రారంభమైంది!`,
  typingStatus: (name) => `${name} టైప్ చేస్తున్నారు...`,
  onlinePlayerLabel: 'ఆటగాడు',
  tableChatTitle: 'లైవ్ టేబుల్ చాట్',
  opponentPlaying: 'ఆడుతున్నారు...',
  quickChats: ['శుభాకాంక్షలు!', 'మంచి కదలిక!', '6 వచ్చింది!', 'మీ వంతు!', 'బాగుంది!'],
  offlineBanner: 'ఆఫ్‌లైన్ మోడ్ — లోకల్ ఆట సిద్ధం',
};

const gu: TranslationPack = {
  ...hi,
  appName: 'રોયલ લુડો',
  loadingApp: 'રોયલ લુડો લોડ થઈ રહ્યું છે...',
  changeLanguage: 'ભાષા',
  chooseLanguageTitle: 'તમારી ભાષા પસંદ કરો',
  chooseLanguageSub: 'રમતના બધા બટનો અને સંદેશા તમારી પસંદ કરેલી ભાષામાં દેખાશે',
  languageChangedNote: 'તમે ગમે ત્યારે ભાષા બદલી શકો છો',
  close: 'બંધ કરો',

  profile: 'પ્રોફાઇલ',
  login: 'લૉગિન કરો',
  profileSet: 'પ્રોફાઇલ તૈયાર',
  addNamePhoto: 'નામ અને ફોટો મૂકો',
  tapForOnline: 'ઓનલાઇન માટે ટેપ કરો',
  chatLabel: 'ચેટ',
  voiceLabel: 'વોઇસ',
  voiceLiveLabel: (c) => `વોઇસ (${c})`,

  welcomeTitle: 'નમસ્તે! રોયલ લુડોમાં તમારું સ્વાગત છે',
  welcomeSignedIn: 'ઓનલાઇન રમો, મિત્રોને રૂમ કોડ મોકલો અને વોઇસ ચેટની મજા લો!',
  welcomeSignedOut: 'નીચેથી તમારો મનપસંદ મોડ પસંદ કરો અથવા પ્રોફાઇલ માટે લૉગિન કરો!',
  modeOnlineSub: 'ઓનલાઇન મેચિંગ',
  modeFriendsSub: 'પ્રાઇવેટ રૂમ કોડ',
  modeComputerSub: 'ઓફલાઇન બોટ મેચ',
  modePassPlaySub: 'એક ફોનમાં ૨–૪ મિત્રો',
  voiceChatBtn: 'વોઇસ ચેટ',
  inviteFriendsBtn: 'મિત્રો બોલાવો',
  linkCopied: 'લિંક કોપી!',
  rulesHelpBtn: 'નિયમો / મદદ',

  navProfile: 'પ્રોફાઇલ',
  navFriendsRoom: 'મિત્ર રૂમ',
  navHome: 'હોમ',
  navOnline: 'ઓનલાઇન',
  navRules: 'નિયમો',

  computerSheetTitle: 'કમ્પ્યુટર (બોટ) સાથે રમો',
  bot1v1Title: '૧ વિરુદ્ધ ૧ બોટ',
  bot1v1Sub: 'ઝડપી મુકાબલો · ૨ ખેલાડી',
  bot1v3Title: '૧ વિરુદ્ધ ૩ બોટ',
  bot1v3Sub: 'ક્લાસિક ૪ ખેલાડી બોર્ડ',
  playBtn: 'રમો',
  passPlaySheetTitle: 'Pass & Play (લોકલ ખેલાડી)',
  pp2p: '૨ મિત્રો (સામસામે)',
  pp4p: '૪ મિત્રો (પૂરું બોર્ડ)',
  seatHuman: 'માનવ',
  seatBot: 'બોટ',
  seatOff: 'બંધ',
  startGameBtn: 'રમત શરૂ કરો',

  offlineMatchTag: 'ઓફલાઇન મેચ',
  recentMoves: 'તાજેતરની ચાલ',
  rollDiceBtn: 'પાસો ફેંકો',
  rollingDiceBtn: 'ફરે છે...',
  selectTokenBtn: 'કૂકરી પસંદ કરો',
  movingTokenBtn: 'ચાલે છે...',
  waitingBtn: 'રાહ જુઓ...',
  yourTurn: 'તમારો વારો',
  botThinking: 'બોટ રમે છે',
  pleaseWait: 'રાહ જુઓ',
  rolling: 'પાસો ફરે છે...',
  chooseToken: 'કૂકરી પસંદ કરો',
  moving: 'ચાલી રહી છે',
  waitingStatus: 'રાહ જુઓ',
  homeProgress: (h, t = 4) => `ઘર ${h}/${t}`,
  outProgress: (c) => `બહાર ${c}`,
  cutsProgress: (c) => `કાપ્યા ${c}`,
  initialPrompt: 'પાસો ફેંકીને રમત શરૂ કરો',
  offlineStarted: (c) => `ઓફલાઇન મેચ શરૂ · ${c} ખેલાડીઓ`,
  turnPrompt: (n) => `${n} નો વારો — પાસો ફેંકો`,
  rolledMoveOne: (n, v, t) => `${n} ને ${v} આવ્યા — કૂકરી #${t} ચાલો`,
  rolledMoveSelect: (n, v) => `${n} ને ${v} આવ્યા — કૂકરી પસંદ કરો`,
  noMovesMsg: (n, v) => `${n} ને ${v} આવ્યા — કોઈ ચાલ નથી`,
  threeSixesMsg: (n) => `સતત ત્રણ ૬! ${n} નો વારો રદ`,
  bonusCut: 'કાપવાનો બોનસ!',
  bonusHome: 'હોમ બોનસ!',
  bonusSix: '૬ આવ્યા!',
  bonusTurnMsg: (r, n) => `${r} ${n} ફરી રમશે`,
  winMatchMsg: (n) => `${n} મેચ જીતી ગયા!`,
  tokenMovedMsg: (n, t) => `${n} એ કૂકરી #${t} ચાલી`,
  tokenExitedMsg: (n, t) => `${n} એ કૂકરી #${t} બહાર કાઢી`,
  tokenHomeMsg: (n, t) => `${n} ની કૂકરી #${t} ઘરે પહોંચી!`,
  tokenCapturedMsg: (n, v) => `${n} એ ${v} ની કૂકરી કાપી!`,

  colors: { red: 'લાલ', green: 'લીલો', yellow: 'પીળો', blue: 'વાદળી' },
  genders: { male: 'પુરુષ', female: 'મહિલા', other: 'અન્ય', unspecified: '' },

  matchPaused: 'મેચ રોકાયેલ છે',
  resumeMatch: 'રમત ચાલુ રાખો',
  restartMatch: 'ફરીથી શરૂ કરો',
  mainMenu: 'મુખ્ય લોબી',
  matchComplete: 'મેચ પૂર્ણ',
  playerWins: (n) => `${n} જીતી ગયા!`,
  playAgain: 'ફરી રમો',
  changeSetup: 'લોબીમાં જાઓ',
  lobbyStartWithBots: 'અત્યારે જ મેચ શરૂ કરો',
  lobbySearchingAiCountdown: (s) => `ઓનલાઇન ખેલાડી શોધી રહ્યા છીએ... ${s}s`,
  lobbyAiFallbackHint: 'તમારા ટેબલ માટે ઓનલાઇન ખેલાડી જોડાઈ રહ્યા છે...',
  lobbyAiWaitMore: 'વધુ રાહ જુઓ',
  lobbyAiAutoPaused: 'ઓટો મેચિંગ રોકાયેલ છે — મિત્રોની રાહ ચાલુ છે',
  lobbyAiResumeAuto: 'ઓટો મેચિંગ ચાલુ કરો',
  lobbyAiJoinedStartMsg: (names) => `${names} જોડાયા — મેચ શરૂ!`,
  typingStatus: (name) => `${name} ટાઇપ કરી રહ્યા છે...`,
  onlinePlayerLabel: 'ખેલાડી',
  tableChatTitle: 'લાઇવ ટેબલ ચેટ',
  opponentPlaying: 'રમી રહ્યા છે...',
  quickChats: ['શુભેચ્છા!', 'સરસ ચાલ!', '૬ આવ્યા!', 'તમારો વારો!', 'શાબાશ!'],
  offlineBanner: 'ઓફલાઇન મોડ — લોકલ રમત તૈયાર છે',
};

const TRANSLATIONS: Record<AppLanguage, TranslationPack> = {
  hi,
  en,
  hinglish,
  mr,
  bn,
  ta,
  te,
  gu,
};

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: TranslationPack;
  activeOption: LanguageOption;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'hi',
  setLang: () => {},
  t: hi,
  activeOption: LANGUAGES[0],
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(getInitialLanguage);

  const activeOption = useMemo(
    () => LANGUAGES.find((l) => l.id === lang) || LANGUAGES[0],
    [lang]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = activeOption.htmlLang;
    }
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage failures
    }
  }, [activeOption.htmlLang, lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t: TRANSLATIONS[lang] || hi,
      activeOption,
    }),
    [activeOption, lang, setLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
