import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View, type ScrollViewProps } from 'react-native';
import { useAppLanguage } from './AppLanguage';
import { wordnetNotice } from './dictionaryNotice';
import { MUSIC_TRACKS } from './musicLibrary';
import type { Palette } from './readingAppearance';

const ninadaNotice = 'MIT License\n\nCopyright (c) 2026 Hemanth HM <hemanth@h3manth.com> (https://h3manth.com)\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.';

const lucideNotice = `ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.`;

type Props = {colors:Palette; scrollProps:ScrollViewProps};

export function ProfilePrivacy({colors, scrollProps}: Props) {
  const {appLanguage} = useAppLanguage();
  const styles = createStyles(colors);
  return <ScrollView {...scrollProps} contentContainerStyle={styles.settingsList}>
      <Text style={styles.imageHelp}>{appLanguage === 'hi' ? 'गोपनीयता नीति का प्रारूप · 18 नवंबर 2026' : 'Privacy policy draft · 18 November 2026'}</Text>
      {[
        ["Your device", "आपका डिवाइस", "Reading progress, saved passages, notes, preferences and downloaded content are stored on your device. Photos you select for backgrounds are copied into the app. Your device or backup provider may include app data in backups according to your settings.", "पढ़ने की स्थिति, सहेजे गए अंश, नोट्स, प्राथमिकताएँ और डाउनलोड की गई सामग्री आपके डिवाइस पर रहती है। पृष्ठभूमि के लिए चुने गए चित्रों की प्रतियाँ ऐप में रखी जाती हैं। आपकी सेटिंग के अनुसार डिवाइस या बैकअप सेवा ऐप डेटा का बैकअप ले सकती है।"],
        ["Downloads", "डाउनलोड", "The app checks GitHub for book updates. Book files come from GitHub, the optional dictionary from GitHub, and optional voice files from Hugging Face and GitHub. These services may receive your IP address, requested file, request time and other technical details and retain logs under their own policies. Downloads may use mobile data.", "ऐप GitHub पर किताबों के अपडेट देखता है। पुस्तकें GitHub से, वैकल्पिक शब्दकोश GitHub से और वैकल्पिक वॉइस फ़ाइलें Hugging Face और GitHub से डाउनलोड होती हैं। इन सेवाओं को आपका IP पता, फ़ाइल का नाम, अनुरोध का समय और तकनीकी जानकारी मिल सकती है; वे अपनी नीतियों के अनुसार लॉग रख सकती हैं। डाउनलोड में मोबाइल डेटा लग सकता है।"],
        ["On-device features", "डिवाइस पर चलने वाली सुविधाएँ", "The voice model reads text and the dictionary looks up words on your device. These features do not send the passage or lookup word to a remote service. An internet connection is needed to download their files first.", "वॉइस मॉडल पाठ पढ़ता है और शब्दकोश शब्दों का अर्थ आपके डिवाइस पर खोजता है। ये सुविधाएँ अंश या खोजा गया शब्द किसी दूरस्थ सेवा को नहीं भेजतीं। पहली बार फ़ाइलें डाउनलोड करने के लिए इंटरनेट चाहिए।"],
        ["Photos, copy and sharing", "चित्र, कॉपी और शेयर", "Choosing photos is optional. Copy puts the selected text on your device clipboard. Sharing opens the system share sheet; the app you choose receives what you share and applies its own privacy policy. External links open other services and their policies apply.", "चित्र चुनना वैकल्पिक है। कॉपी करने पर चुना हुआ पाठ डिवाइस के क्लिपबोर्ड पर जाता है। शेयर करने पर सिस्टम की शेयर सूची खुलती है; चुने गए ऐप को साझा की गई सामग्री मिलती है और उसकी अपनी गोपनीयता नीति लागू होती है। बाहरी लिंक पर संबंधित सेवा की नीति लागू होती है।"],
        ["Accounts and analytics", "खाते और विश्लेषण", "This version does not require a DivineCanvas account and has no advertising or analytics feature. We do not sell your personal information. Other services you choose to use have their own privacy policies.", "इस संस्करण में DivineCanvas खाता आवश्यक नहीं है और विज्ञापन या विश्लेषण की सुविधा नहीं है। हम आपकी व्यक्तिगत जानकारी नहीं बेचते। आपके द्वारा उपयोग की जाने वाली अन्य सेवाओं की अपनी गोपनीयता नीतियाँ हैं।"],
        ["Account and sync", "खाता और सिंक", "Appwrite processes email sign-in and stores your profile name. An optional phone number saved in an earlier version may remain on your account. It is unused for SMS and sign-in. If enabled, sync sends book and passage IDs and timestamps. Turning sync off stops this device from syncing. Delete your account in Profile to remove synced cloud positions.", "Appwrite ईमेल साइन-इन संभालता है और आपका प्रोफ़ाइल नाम रखता है। पुराने संस्करण में सहेजा गया वैकल्पिक फ़ोन नंबर आपके खाते में रह सकता है। उसका उपयोग एसएमएस या साइन-इन के लिए नहीं होता। सिंक चालू करने पर पुस्तक और अंश की आईडी व पढ़ने का समय भेजा जाता है। सिंक बंद करने पर इस डिवाइस का सिंक रुक जाता है। क्लाउड में सहेजी गई पढ़ने की स्थिति हटाने के लिए प्रोफ़ाइल में खाता हटाएँ।"],
        ["Translation reports", "अनुवाद की रिपोर्ट", "Reports send your message, book and passage IDs, language and edition to Appwrite. You can report without signing in. Pending reports are saved on your device and retried when connected. Leave personal information out of reports.", "रिपोर्ट भेजने पर आपका संदेश, पुस्तक और अंश की आईडी, भाषा और संस्करण Appwrite को भेजे जाते हैं। आप बिना साइन-इन रिपोर्ट भेज सकते हैं। लंबित रिपोर्ट डिवाइस पर सहेजी जाती हैं और कनेक्शन मिलने पर फिर भेजी जाती हैं। कृपया रिपोर्ट में निजी जानकारी न लिखें।"],
        ["Deleting data", "डेटा हटाना", "You can remove downloaded books, the dictionary and the voice model in the app. Removing a book keeps its notes and progress. Uninstalling normally removes local app data; device or cloud backups may remain and can be managed with your backup provider. Third-party services control their own logs.", "आप ऐप में डाउनलोड की गई पुस्तकें, शब्दकोश और वॉइस मॉडल हटा सकते हैं। पुस्तक हटाने पर उसके नोट्स और पढ़ने की स्थिति बनी रहती है। ऐप हटाने पर आम तौर पर स्थानीय डेटा हट जाता है; डिवाइस या क्लाउड बैकअप रह सकते हैं, जिन्हें आप अपनी बैकअप सेवा में प्रबंधित कर सकते हैं। अन्य सेवाएँ अपने लॉग स्वयं नियंत्रित करती हैं।"],
        ["Questions", "सवाल", "Contact DivineCanvas at adarshmaurya7@gmail.com for privacy or account-deletion questions.", "गोपनीयता या खाता हटाने से जुड़े सवालों के लिए DivineCanvas से adarshmaurya7@gmail.com पर संपर्क करें।"],
      ].map(([enTitle, hiTitle, enText, hiText]) => <View key={enTitle} style={styles.settingsCredits}><Text accessibilityRole="header" style={styles.settingsMenuTitle}>{appLanguage === 'hi' ? hiTitle : enTitle}</Text><Text style={styles.settingsCreditText}>{appLanguage === 'hi' ? hiText : enText}</Text></View>)}
    </ScrollView>;
}

export function ProfileCredits({colors, scrollProps}: Props) {
  const {appLanguage,t} = useAppLanguage();
  const [showNinadaLicense, setShowNinadaLicense] = useState(false);
  const [showIconLicense, setShowIconLicense] = useState(false);
  const [showDictionaryLicense, setShowDictionaryLicense] = useState(false);
  const styles = createStyles(colors);
  return <ScrollView {...scrollProps} contentContainerStyle={styles.settingsList}>
      <View style={styles.settingsCredits}>
        <Text style={styles.settingsMenuTitle}>{t("Books")}</Text>
        <Text style={styles.settingsCreditText}>{t("Bhagavad Gita Hindi and English translations by Hansi Gita Bhawan Trust.")}</Text>
        <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://gitabhawan.org.in/gita/research')} style={styles.settingsCreditLink}>{t("View source and terms ↗")}</Text>
        <Text style={styles.settingsCreditText}>{t("Ramayana and Mahabharata: Itihasa corpus by Rahul Aralikatte and colleagues, based on Manmatha Nath Dutt’s English translations. OCR text may contain errors.")}</Text>
        <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://aclanthology.org/2021.wat-1.22/')} style={styles.settingsCreditLink}>{t("Itihasa source ↗")}</Text>
        <Text style={styles.settingsCreditText}>{t("Ramcharitmanas passages: WirelessAlien/Ramcharitmanas, sourced from the IIT Kanpur Ramcharitmanas project. Board reference: Chalisa Sangrah. Meanings are original summaries.")}</Text>
        <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://github.com/WirelessAlien/Ramcharitmanas')} style={styles.settingsCreditLink}>{appLanguage==='hi' ? 'प्रश्नावली पाठ का स्रोत ↗' : 'Prashnavali passage source ↗'}</Text>
        <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://chalisasangrah.in/Prashnavali')} style={styles.settingsCreditLink}>{appLanguage==='hi' ? 'प्रश्नावली का संदर्भ ↗' : 'Prashnavali board reference ↗'}</Text>
      </View>
      <View style={styles.settingsCredits}>
        <Text style={styles.settingsMenuTitle}>{t("Reading voice")} · {t("Music")}</Text>
        <Text style={styles.settingsCreditText}>{t("Reading voice: Paradee by Sahil Mahendrakar.")}</Text>
        <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://github.com/sahilmahendrakar/paradee')} style={styles.settingsCreditLink}>{t("Voice source ↗")}</Text>
        <Text style={styles.settingsCreditText}>Kokoro 82M · hexgrad and ONNX Community · Apache 2.0</Text>
        <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX')} style={styles.settingsCreditLink}>{appLanguage==='hi'?'Kokoro स्रोत और लाइसेंस ↗':'Kokoro source and license ↗'}</Text>
        <Text style={styles.settingsCreditText}>Ninada · Hemanth HM · model weights CC BY 4.0 · tokenizer adapted from MIT-licensed code</Text>
        <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://huggingface.co/gnumanth/ninada')} style={styles.settingsCreditLink}>{appLanguage==='hi'?'Ninada मॉडल स्रोत ↗':'Ninada model source ↗'}</Text>
        <Text accessibilityRole="button" accessibilityState={{expanded:showNinadaLicense}} onPress={() => setShowNinadaLicense(value=>!value)} style={styles.settingsCreditLink}>{showNinadaLicense?(appLanguage==='hi'?'Ninada लाइसेंस छिपाएँ':'Hide Ninada code license'):(appLanguage==='hi'?'Ninada कोड लाइसेंस देखें':'View Ninada code license')}</Text>
        {showNinadaLicense && <Text selectable style={styles.settingsCreditText}>{ninadaNotice}</Text>}
        {MUSIC_TRACKS.map(track => <View key={track.id} style={{gap:4}}><Text style={styles.settingsCreditText}>{track.title} · {track.artist} · CC BY 4.0</Text><Text accessibilityRole="link" onPress={() => void Linking.openURL(track.source)} style={styles.settingsCreditLink}>{t("Music source ↗")}</Text></View>)}
        <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://creativecommons.org/licenses/by/4.0/')} style={styles.settingsCreditLink}>{t("License ↗")}</Text>
      </View>
      <View style={styles.settingsCredits}>
        <Text style={styles.settingsMenuTitle}>{t("Dictionary")}</Text>
        <Text style={styles.settingsCreditText}>{t("Open English WordNet 2025, based on Princeton WordNet. Licensed under CC BY 4.0 and the Princeton WordNet license.")}</Text>
        <Text accessibilityRole="button" accessibilityState={{expanded:showDictionaryLicense}} onPress={() => setShowDictionaryLicense(value => !value)} style={styles.settingsCreditLink}>{showDictionaryLicense ? t("Hide full notice") : t("View full notice")}</Text>
        {showDictionaryLicense && <Text style={styles.settingsCreditText}>{wordnetNotice}</Text>}
        <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://github.com/globalwordnet/english-wordnet/blob/2025-edition/LICENSE.md')} style={styles.settingsCreditLink}>{t("Dictionary source and license ↗")}</Text>
      </View>
      <View style={styles.settingsCredits}>
        <Text style={styles.settingsCreditText}>{appLanguage === 'hi' ? 'पठन के चित्र परियोजना स्वामी द्वारा उपलब्ध कराए गए हैं।' : 'Reading images were supplied by the project owner.'}</Text>
        <Text style={styles.settingsCreditText}>{t("Settings icon by Lucide Icons and Contributors.")}</Text>
        <Text accessibilityRole="button" accessibilityState={{expanded:showIconLicense}} onPress={() => setShowIconLicense(value => !value)} style={styles.settingsCreditLink}>{showIconLicense ? t("Hide icon license") : t("View icon license")}</Text>
        {showIconLicense && <Text style={styles.settingsCreditText}>{lucideNotice}</Text>}
      </View>
    </ScrollView>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  settingsList:{paddingHorizontal:24,paddingTop:16,paddingBottom:32},
  settingsCredits:{paddingTop:24,paddingBottom:16,gap:8},
  settingsCreditText:{fontSize:13,lineHeight:20,color:colors.muted},
  settingsCreditLink:{fontSize:13,lineHeight:20,color:colors.accent,textDecorationLine:"underline",alignSelf:"flex-start"},
  settingsMenuTitle:{fontSize:16,fontWeight:'600',color:colors.ink},
  imageHelp:{fontSize:13,lineHeight:20,color:colors.muted,marginTop:6},
});
