import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import appHtml from './appHtml';

const KEY = 'sinag-pe-v1';

export default function App() {
  const web = useRef(null);
  const scanId = useRef(null);
  const [page, setPage] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [, askCamera] = useCameraPermissions();

  const load = useCallback(async () => {
    try {
      const saved = await AsyncStorage.getItem(KEY);
      const value = JSON.stringify(saved).replace(/</g, '\\u003c');
      setPage(p => ({ n: (p?.n ?? 0) + 1, html: appHtml.replace('__SAVED__', () => value) }));
    } catch {
      Alert.alert('Could not read saved scores', 'Close and reopen the app. Do not delete Expo Go.');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const reply = (id, value) =>
    web.current?.injectJavaScript(`window.__reply(${id}, ${JSON.stringify(value ?? null)}); true;`);

  const closeScan = value => {
    if (scanId.current === null) return; // the camera reports a code many times
    reply(scanId.current, value);
    scanId.current = null;
    setScanning(false);
  };

  const onMessage = async e => {
    const { id, type, data } = JSON.parse(e.nativeEvent.data);
    try {
      if (type === 'save') await AsyncStorage.setItem(KEY, data);
      if (type === 'scan') {
        const { granted } = await askCamera();
        if (!granted) {
          Alert.alert('Camera blocked', 'Allow the camera for Expo Go in Settings, or use Import files.');
          return reply(id, null);
        }
        scanId.current = id;
        setScanning(true);
      }
      if (type === 'share') {
        const file = new File(Paths.cache, data.path);
        file.create({ overwrite: true });
        file.write(data.data);
        await Sharing.shareAsync(file.uri);
        reply(id);
      }
    } catch (err) {
      Alert.alert('Something went wrong', String(err?.message ?? err));
      if (id) reply(id);
    }
  };

  if (!page) return <View style={styles.root} />;
  return (
    <View style={styles.root}>
      <WebView
        key={page.n}
        ref={web}
        source={{ html: page.html, baseUrl: 'https://sinag.local/' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        onContentProcessDidTerminate={load}
        contentInsetAdjustmentBehavior="never"
        style={styles.root}
      />
      {scanning && (
        <View style={StyleSheet.absoluteFill}>
          <CameraView
            style={StyleSheet.absoluteFill}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => closeScan(data)}
          />
          <Pressable style={styles.close} onPress={() => closeScan(null)}>
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1d5236' },
  close: { position: 'absolute', bottom: 48, alignSelf: 'center', backgroundColor: '#fff', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 24 },
  closeText: { fontWeight: '700', fontSize: 16 },
});
