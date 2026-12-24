import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

export type LineItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
};

export type ThemeKey = 'minimal' | 'dark_gold' | 'navy';

export type InvoiceData = {
  type: 'DEVIS' | 'FACTURE';
  number: string;
  date: string;
  dueDate: string;
  theme: ThemeKey;
  sellerName: string;
  sellerAddress: string;
  sellerSiret: string;
  sellerEmail: string;
  sellerPhone: string;
  clientName: string;
  clientAddress: string;
  clientEmail: string;
  items: LineItem[];
  vatRate: number; // 0, 10 ou 20
  isMicroEnterprise: boolean;
  notes: string;
};

const THEMES = {
  minimal: { headerBg: '#18181b', accent: '#18181b', headerText: '#ffffff', softBg: '#f4f4f5' },
  dark_gold: { headerBg: '#09090b', accent: '#d97706', headerText: '#fbbf24', softBg: '#fffbeb' },
  navy: { headerBg: '#0f172a', accent: '#2563eb', headerText: '#60a5fa', softBg: '#eff6ff' },
};

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 10, color: '#18181b', fontFamily: 'Helvetica', backgroundColor: '#ffffff' },
  header: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, borderRadius: 8, marginBottom: 24 },
  docType: { fontSize: 22, fontWeight: 'bold', letterSpacing: 1 },
  metaText: { fontSize: 9, color: '#e4e4e7', marginTop: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24, gap: 20 },
  col: { width: '48%' },
  label: { fontSize: 8, textTransform: 'uppercase', color: '#71717a', marginBottom: 4, fontWeight: 'bold' },
  bold: { fontWeight: 'bold', fontSize: 11, marginBottom: 2 },
  muted: { color: '#52525b', lineHeight: 1.4 },
  tableHeader: { flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 4, fontWeight: 'bold', fontSize: 9 },
  tableRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#e4e4e7' },
  colDesc: { width: '54%' },
  colQty: { width: '12%', textAlign: 'right' },
  colPrice: { width: '17%', textAlign: 'right' },
  colTotal: { width: '17%', textAlign: 'right', fontWeight: 'bold' },
  totalsBox: { marginTop: 18, marginLeft: 'auto', width: '42%', padding: 12, borderRadius: 6 },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  grandTotal: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#d4d4d8', fontSize: 13, fontWeight: 'bold' },
  notes: { marginTop: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#e4e4e7', fontSize: 9, color: '#52525b' },
  footer: { position: 'absolute', bottom: 24, left: 36, right: 36, textAlign: 'center', fontSize: 8, color: '#71717a', borderTopWidth: 1, borderTopColor: '#e4e4e7', paddingTop: 8 },
});

export function InvoicePDF({ data }: { data: InvoiceData }) {
  const t = THEMES[data.theme];
  const subtotal = data.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const vatAmount = data.isMicroEnterprise ? 0 : (subtotal * data.vatRate) / 100;
  const total = subtotal + vatAmount;

  const fmt = (n: number) => `${n.toFixed(2).replace('.', ',')} €`;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* En-tête */}
        <View style={[styles.header, { backgroundColor: t.headerBg }]}>
          <View>
            <Text style={[styles.docType, { color: t.headerText }]}>{data.type}</Text>
            <Text style={styles.metaText}>N° {data.number}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.metaText, { color: '#ffffff', fontWeight: 'bold' }]}>
              Émis le : {data.date}
            </Text>
            {data.dueDate ? (
              <Text style={styles.metaText}>
                {data.type === 'DEVIS' ? "Valable jusqu'au" : 'Échéance'} : {data.dueDate}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Émetteur / Client */}
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>Émetteur</Text>
            <Text style={styles.bold}>{data.sellerName || 'Votre entreprise'}</Text>
            <Text style={styles.muted}>{data.sellerAddress}</Text>
            {data.sellerSiret ? <Text style={styles.muted}>SIRET : {data.sellerSiret}</Text> : null}
            {data.sellerEmail ? <Text style={styles.muted}>{data.sellerEmail}</Text> : null}
            {data.sellerPhone ? <Text style={styles.muted}>{data.sellerPhone}</Text> : null}
          </View>

          <View style={styles.col}>
            <Text style={styles.label}>Facturé à</Text>
            <Text style={styles.bold}>{data.clientName || 'Nom du client'}</Text>
            <Text style={styles.muted}>{data.clientAddress}</Text>
            {data.clientEmail ? <Text style={styles.muted}>{data.clientEmail}</Text> : null}
          </View>
        </View>

        {/* Tableau des prestations */}
        <View style={[styles.tableHeader, { backgroundColor: t.softBg }]}>
          <Text style={[styles.colDesc, { color: t.accent }]}>Description</Text>
          <Text style={[styles.colQty, { color: t.accent }]}>Qté</Text>
          <Text style={[styles.colPrice, { color: t.accent }]}>Prix HT</Text>
          <Text style={[styles.colTotal, { color: t.accent }]}>Total HT</Text>
        </View>

        {data.items.map((item) => (
          <View key={item.id} style={styles.tableRow}>
            <Text style={styles.colDesc}>{item.description || 'Prestation'}</Text>
            <Text style={styles.colQty}>{item.quantity}</Text>
            <Text style={styles.colPrice}>{fmt(item.unitPrice)}</Text>
            <Text style={styles.colTotal}>{fmt(item.quantity * item.unitPrice)}</Text>
          </View>
        ))}

        {/* Totaux */}
        <View style={[styles.totalsBox, { backgroundColor: t.softBg }]}>
          <View style={styles.totalLine}>
            <Text>Total HT</Text>
            <Text>{fmt(subtotal)}</Text>
          </View>
          <View style={styles.totalLine}>
            <Text>{data.isMicroEnterprise ? 'TVA (0 %)' : `TVA (${data.vatRate} %)`}</Text>
            <Text>{fmt(vatAmount)}</Text>
          </View>
          <View style={styles.grandTotal}>
            <Text style={{ color: t.accent }}>Total TTC</Text>
            <Text style={{ color: t.accent }}>{fmt(total)}</Text>
          </View>
        </View>

        {/* Notes / Conditions */}
        {data.notes ? (
          <View style={styles.notes}>
            <Text style={{ fontWeight: 'bold', marginBottom: 4, color: '#18181b' }}>
              Conditions & Notes
            </Text>
            <Text>{data.notes}</Text>
          </View>
        ) : null}

        {/* Mentions légales pied de page */}
        <View style={styles.footer}>
          <Text>
            {data.sellerName} {data.sellerSiret ? `— SIRET : ${data.sellerSiret}` : ''}
            {data.isMicroEnterprise ? ' — TVA non applicable, art. 293 B du CGI' : ''}
          </Text>
        </View>
      </Page>
    </Document>
  );
}