import { SafeAreaView, StyleSheet, Text, View } from "react-native";

const items = [
  ["01", "Research", "Find and understand information."],
  ["02", "Create", "Turn ideas into useful content."],
  ["03", "Build", "Develop software with guided agents."],
  ["04", "Operate", "Coordinate approved workflows."],
];

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.brand}>A <Text style={styles.brandAccent}>ALPHA AI</Text></Text>
        <Text style={styles.eyebrow}>ONE INTELLIGENCE. MANY CAPABILITIES.</Text>
        <Text style={styles.heading}>Your work,{"\n"}<Text style={styles.accent}>amplified.</Text></Text>
        <Text style={styles.body}>A unified workspace for thinking, creating, building, and getting meaningful work done.</Text>
        <View style={styles.notice}><View style={styles.dot}/><Text style={styles.noticeText}>Foundation build. AI providers are not connected yet.</Text></View>
        <View style={styles.grid}>
          {items.map(([number, title, detail]) => <View key={title} style={styles.card}><Text style={styles.number}>{number}</Text><Text style={styles.cardTitle}>{title}</Text><Text style={styles.detail}>{detail}</Text></View>)}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#080b12" },
  container: { flex: 1, padding: 24, justifyContent: "center" },
  brand: { color: "#7be5df", fontSize: 18, fontWeight: "800", letterSpacing: 2, marginBottom: 54 },
  brandAccent: { color: "#f2f5fb" },
  eyebrow: { color: "#7be5df", fontSize: 10, letterSpacing: 2, marginBottom: 18 },
  heading: { color: "#f2f5fb", fontSize: 58, lineHeight: 61, fontWeight: "800", letterSpacing: -3 },
  accent: { color: "#8ba8ff" },
  body: { color: "#aeb8ca", fontSize: 15, lineHeight: 24, marginTop: 18, maxWidth: 500 },
  notice: { flexDirection: "row", alignItems: "center", backgroundColor: "#101a2a", borderColor: "#26354b", borderWidth: 1, borderRadius: 9, padding: 12, marginTop: 24, alignSelf: "flex-start" },
  dot: { width: 7, height: 7, borderRadius: 5, backgroundColor: "#7be5df", marginRight: 10 },
  noticeText: { color: "#c4ccda", fontSize: 11 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 28 },
  card: { width: "48%", minHeight: 112, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: "#242c3b", backgroundColor: "#101522" },
  number: { color: "#7be5df", fontSize: 10 },
  cardTitle: { color: "#f2f5fb", fontWeight: "700", fontSize: 16, marginTop: 10 },
  detail: { color: "#929bad", fontSize: 11, lineHeight: 16, marginTop: 4 }
});
