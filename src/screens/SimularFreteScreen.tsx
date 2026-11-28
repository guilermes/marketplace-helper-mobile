import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton } from '@/components/DetailPage';
import { FieldInput } from '@/components/settings/FieldInput';
import { parseDecimal } from '@/utils/format';
import { FreightEstimateCard } from '../components/FreightEstimatedCard';
import { MeasureGauge } from '../components/MeasureGauge';
import { BoxMeasurementFlow } from '../components/measurement/BoxMeasurementFlow';
import { ScreenHeader } from '../components/Screenheader';
import { radius, spacing, Theme } from '../constants/theme';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import { api, type Medidas } from '../lib/api';
import { estimateFreight, toMedidas } from '../services/freight';
import type { BoxDimensions } from '../services/measurements';
import { readWeightFromScale, ScaleCancelledError } from '../services/scale';

type Busy = 'scale' | 'saving' | null;

type ProdutoParaMedir = {
  sku: string;
  medidas: Partial<Medidas>;
  voltar: () => void;
};

const measureFields = [
  { key: 'altura', label: 'Altura', unit: 'cm' },
  { key: 'largura', label: 'Largura', unit: 'cm' },
  { key: 'comprimento', label: 'Comprimento', unit: 'cm' },
  { key: 'peso', label: 'Peso', unit: 'kg' },
] as const;

const measureText = (value?: number) => value == null ? '' : String(value).replace('.', ',');

const errorMessage = (e: unknown, fallback: string) =>
  e instanceof Error ? e.message : fallback;

export function SimularFreteScreen({ produto }: { produto?: ProdutoParaMedir }) {
  const router = useRouter();
  const { colors, components, typography } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [photoUris, setPhotoUris] = useState<{ top: string; side: string } | null>(null);
  const [measurementVisible, setMeasurementVisible] = useState(false);
  const [dimensions, setDimensions] = useState<BoxDimensions | null>(null);
  const [weight, setWeight] = useState<number | null>(null);
  const [busy, setBusy] = useState<Busy>(null);

  const [sku, setSku] = useState('');
  const code = produto?.sku ?? sku.trim();
  const [original] = useState(() => ({
    altura: measureText(produto?.medidas.altura),
    largura: measureText(produto?.medidas.largura),
    comprimento: measureText(produto?.medidas.comprimento),
    peso: measureText(produto?.medidas.peso),
  }));
  const [edited, setEdited] = useState(original);
  const [saveError, setSaveError] = useState<string | null>(null);
  const hasEdits = measureFields.some(({ key }) => edited[key] !== original[key]);
  const [priceText, setPriceText] = useState('');
  const queryClient = useQueryClient();

  // Preço de venda válido (ou null): o frete do Mercado Livre depende dele.
  const parsedPrice = parseDecimal(priceText);
  const price = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : null;
  const scaleAbort = useRef<AbortController | null>(null);

  // Se a tela for fechada durante a espera, para de consultar a API.
  useEffect(() => () => scaleAbort.current?.abort(), []);

  const quoteInput = useMemo(
    () => dimensions !== null && weight !== null && price !== null ? { dimensions, weight, price } : null,
    [dimensions, weight, price],
  );
  const [settledInput, setSettledInput] = useState<typeof quoteInput>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSettledInput(quoteInput), 500);
    return () => clearTimeout(timer);
  }, [quoteInput]);

  const readyInput = quoteInput === settledInput ? settledInput : null;
  const quote = useQuery({
    queryKey: ['frete', readyInput],
    queryFn: readyInput
      ? () => estimateFreight(readyInput.dimensions, readyInput.weight, readyInput.price)
      : skipToken,
    retry: false,
  });
  const estimate = quote.data ?? null;
  const estimating = quoteInput !== null && (!readyInput || quote.isFetching);
  const estimateError = quote.error?.message;

  /** Abre o fluxo de duas fotos e aplica o resultado aos mostradores de frete. */
  const handleMeasurementComplete = (
    measuredDimensions: BoxDimensions,
    photos: { top: string; side: string },
  ) => {
    if (produto) {
      setEdited((current) => ({
        ...current,
        altura: measureText(measuredDimensions.height),
        largura: measureText(measuredDimensions.width),
        comprimento: measureText(measuredDimensions.depth),
      }));
      setSaveError(null);
    } else {
      setDimensions(measuredDimensions);
    }
    setPhotoUris(photos);
    setMeasurementVisible(false);
  };

  /** Espera a balança enviar o peso do SKU informado (ela grava o peso direto na API). */
  const handleConnectScale = async () => {
    if (busy) return;

    if (!code) {
      Alert.alert('Informe o SKU', 'Digite o SKU do produto antes de pesar: a balança grava o peso nesse SKU.');
      return;
    }

    const controller = new AbortController();
    scaleAbort.current = controller;
    setBusy('scale');
    try {
      const measuredWeight = await readWeightFromScale(code, { signal: controller.signal });
      if (produto) {
        setEdited((current) => ({ ...current, peso: measureText(measuredWeight) }));
        setSaveError(null);
      } else {
        setWeight(measuredWeight);
      }
      void queryClient.invalidateQueries({ queryKey: ['produtos'] });
      void queryClient.invalidateQueries({ queryKey: ['anuncios'] });
    } catch (e) {
      if (!controller.signal.aborted && !(e instanceof ScaleCancelledError)) {
        Alert.alert(
          'Balança indisponível',
          errorMessage(e, 'Não foi possível obter o peso. Tente novamente.'),
        );
      }
    } finally {
      scaleAbort.current = null;
      setBusy(null);
    }
  };

  const handleCancelScale = () => scaleAbort.current?.abort();

  /** A atualização pelo produto envia apenas os campos alterados. */
  const handleSaveToSku = async () => {
    if (busy) return;
    if (!code) {
      Alert.alert('Informe o SKU', 'Digite o SKU do produto para salvar as medidas.');
      return;
    }

    let medidas: Partial<Medidas>;
    if (produto) {
      medidas = {};
      for (const { key, label } of measureFields) {
        if (edited[key] === original[key]) continue;
        const value = parseDecimal(edited[key]);
        if (!Number.isFinite(value) || value <= 0) {
          setSaveError(`Informe um valor maior que zero para ${label.toLowerCase()}.`);
          return;
        }
        medidas[key] = value;
      }
      if (Object.keys(medidas).length === 0) return;
    } else {
      if (dimensions === null || weight === null) return;
      medidas = toMedidas(dimensions, weight);
    }

    setSaveError(null);
    setBusy('saving');
    try {
      const result = await api.setMedidas(code, medidas);
      if (result.afetados === 0) throw new Error('Nenhum produto encontrado para este SKU.');
      const updates = ['produtos', 'anuncios', 'dashboard'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      );
      if (produto) {
        await Promise.all(updates);
        produto.voltar();
      } else {
        Alert.alert('Pronto', 'Medidas salvas no produto.');
      }
    } catch (e) {
      const message = errorMessage(e, 'Não foi possível salvar. Tente novamente.');
      if (produto) setSaveError(message);
      else Alert.alert('Não foi possível salvar', message);
    } finally {
      setBusy(null);
    }
  };

  /** Conclui a simulação: limpa os dados (para a próxima) e volta para a Home. */
  const handleOk = () => {
    setPhotoUris(null);
    setDimensions(null);
    setWeight(null);
    setSku('');
    setPriceText('');
    router.navigate('/');
  };

  // Com o frete na tela, o "Ok!" vira a ação principal (única sólida).
  const cameraIsPrimary = estimate === null;
  const hasMeasures = dimensions !== null && weight !== null;
  const disabled = busy !== null;

  return (
    <SafeAreaView style={components.screen} edges={produto ? ['top', 'bottom'] : ['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {produto ? <BackButton onPress={produto.voltar} /> : null}
        <ScreenHeader
          title={produto ? 'Atualizar peso e medidas' : 'Simule o frete!'}
          subtitle={produto
            ? 'Edite os valores ou use a câmera e a balança para obter novas medidas.'
            : 'Meça a caixa em duas fotos com um marcador ArUco: uma vista superior e uma lateral. Depois, conecte a balança para obter o peso do produto.'}
        />

        <View style={styles.skuBox}>
          <FieldInput
            label="SKU do produto"
            value={produto?.sku ?? sku}
            onChangeText={(value) => {
              if (value.trim().toLowerCase() !== sku.trim().toLowerCase()) setWeight(null);
              setSku(value);
            }}
            autoCapitalize="characters"
            placeholder="Ex.: SKA"
            editable={!produto && !disabled}
          />
          <Text style={typography.small}>
            Digite o mesmo SKU na balança. Toque em “Conectar à balança” e só então pese o produto.
          </Text>
          {!produto ? (
            <>
              <FieldInput
                label="Preço de venda (R$)"
                value={priceText}
                onChangeText={setPriceText}
                keyboardType="decimal-pad"
                placeholder="Ex.: 129,90"
              />
              <Text style={typography.small}>O frete do Mercado Livre depende do preço do anúncio.</Text>
            </>
          ) : null}
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => setMeasurementVisible(true)}
            disabled={disabled}
            accessibilityRole="button"
            style={({ pressed }) => [
              cameraIsPrimary ? components.buttonPrimary : components.buttonOutline,
              styles.button,
              pressed &&
                (cameraIsPrimary
                  ? components.buttonPrimaryPressed
                  : components.buttonOutlinePressed),
              disabled && styles.disabled,
            ]}
          >
            <MaterialCommunityIcons
              name="camera-outline"
              size={20}
              color={cameraIsPrimary ? colors.white : colors.text}
            />
            <Text
              style={cameraIsPrimary ? components.buttonPrimaryText : components.buttonOutlineText}
            >
              Medir caixa (2 fotos)
            </Text>
          </Pressable>

          <Pressable
            onPress={handleConnectScale}
            disabled={disabled}
            accessibilityRole="button"
            style={({ pressed }) => [
              components.buttonOutline,
              styles.button,
              pressed && components.buttonOutlinePressed,
              disabled && styles.disabled,
            ]}
          >
            {busy === 'scale' ? (
              <>
                <ActivityIndicator color={colors.primary} />
                <Text style={components.buttonOutlineText}>Aguardando a balança…</Text>
              </>
            ) : (
              <>
                <MaterialCommunityIcons name="scale-balance" size={20} color={colors.text} />
                <Text style={components.buttonOutlineText}>Conectar à balança</Text>
              </>
            )}
          </Pressable>

          {busy === 'scale' ? (
            <Pressable onPress={handleCancelScale} accessibilityRole="button" hitSlop={8}>
              <Text style={[typography.small, styles.cancel, { color: colors.danger }]}>Cancelar espera</Text>
            </Pressable>
          ) : null}
        </View>

        {photoUris ? (
          <View style={[components.card, styles.photoCard]}>
            <View style={styles.photoGroup}>
              <Image source={{ uri: photoUris.top }} style={styles.photo} />
              <Text style={typography.small}>Superior</Text>
            </View>
            <View style={styles.photoGroup}>
              <Image source={{ uri: photoUris.side }} style={styles.photo} />
              <Text style={typography.small}>Lateral</Text>
            </View>
            <View style={styles.photoTexts}>
              <Text style={typography.label}>Fotos analisadas</Text>
              <Text style={typography.small}>Medidas calculadas pela perspectiva do marcador.</Text>
            </View>
          </View>
        ) : null}

        <Text style={[typography.h4, styles.sectionTitle]}>Medidas do produto</Text>
        {produto ? (
          <View style={styles.saveBox}>
            <View style={styles.grid}>
              {measureFields.map(({ key, label, unit }) => (
                <View key={key} style={styles.gridItem}>
                  <FieldInput
                    label={label}
                    accessibilityLabel={`${label} (${unit})`}
                    suffix={unit}
                    value={edited[key]}
                    onChangeText={(value) => {
                      setEdited((current) => ({ ...current, [key]: value }));
                      setSaveError(null);
                    }}
                    keyboardType="decimal-pad"
                    editable={!disabled}
                  />
                </View>
              ))}
            </View>
            {saveError ? <Text style={[typography.small, { color: colors.danger }]}>{saveError}</Text> : null}
            <Pressable
              onPress={handleSaveToSku}
              disabled={disabled || !hasEdits}
              accessibilityRole="button"
              style={({ pressed }) => [
                components.buttonPrimary,
                styles.button,
                pressed && components.buttonPrimaryPressed,
                (disabled || !hasEdits) && styles.disabled,
              ]}
            >
              {busy === 'saving'
                ? <ActivityIndicator color={colors.white} />
                : <Text style={components.buttonPrimaryText}>Salvar peso e medidas</Text>}
            </Pressable>
          </View>
        ) : <View style={styles.grid}>
          <MeasureGauge
            icon="arrow-expand-vertical"
            label="Altura"
            value={dimensions?.height ?? null}
            unit="cm"
            style={styles.gridItem}
          />
          <MeasureGauge
            icon="arrow-expand-horizontal"
            label="Largura"
            value={dimensions?.width ?? null}
            unit="cm"
            style={styles.gridItem}
          />
          <MeasureGauge
            icon="cube-outline"
            label="Profundidade"
            value={dimensions?.depth ?? null}
            unit="cm"
            style={styles.gridItem}
          />
          <MeasureGauge
            icon="weight-kilogram"
            label="Peso"
            value={weight}
            unit="kg"
            style={styles.gridItem}
          />
        </View>}

        {/* Frete: só depois que as medidas e o peso foram obtidos */}
        {!produto && hasMeasures ? (
          <View style={styles.result}>
            {price === null ? (
              <Text style={typography.small}>Informe o preço de venda para calcular o frete.</Text>
            ) : null}

            {estimating ? (
              <View style={styles.estimating}>
                <ActivityIndicator color={colors.primary} />
                <Text style={typography.small}>Calculando o frete…</Text>
              </View>
            ) : null}

            {estimateError ? (
              <View style={styles.estimating}>
                <Text style={[typography.small, { color: colors.danger }]}>{estimateError}</Text>
                <Pressable
                  onPress={() => { void quote.refetch(); }}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    components.buttonOutline,
                    styles.button,
                    pressed && components.buttonOutlinePressed,
                  ]}
                >
                  <Text style={components.buttonOutlineText}>Tentar novamente</Text>
                </Pressable>
              </View>
            ) : null}

            {estimate ? <FreightEstimateCard estimate={estimate} /> : null}

            {estimate ? (
              <View style={styles.saveBox}>
                <Text style={typography.label}>Salvar as medidas no SKU {sku.trim() || '—'} (opcional)</Text>
                <Pressable
                  onPress={handleSaveToSku}
                  disabled={disabled}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    components.buttonOutline,
                    styles.button,
                    pressed && components.buttonOutlinePressed,
                    disabled && styles.disabled,
                  ]}
                >
                  {busy === 'saving' ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : (
                    <Text style={components.buttonOutlineText}>Salvar medidas no SKU</Text>
                  )}
                </Pressable>
              </View>
            ) : null}

            {estimate ? (
              <Pressable
                onPress={handleOk}
                disabled={disabled}
                accessibilityRole="button"
                style={({ pressed }) => [
                  components.buttonPrimary,
                  styles.button,
                  pressed && components.buttonPrimaryPressed,
                  disabled && styles.disabled,
                ]}
              >
                <Text style={components.buttonPrimaryText}>Ok!</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <BoxMeasurementFlow
        visible={measurementVisible}
        onClose={() => setMeasurementVisible(false)}
        onComplete={handleMeasurementComplete}
      />
    </SafeAreaView>
  );
}

const createStyles = (_t: Theme) =>
  StyleSheet.create({
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
    },
    actions: {
      gap: spacing.md,
    },
    button: {
      minHeight: 48,
    },
    disabled: {
      opacity: 0.7,
    },
    photoCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      marginTop: spacing.lg,
    },
    photoGroup: {
      alignItems: 'center',
      gap: 4,
    },
    photo: {
      width: 56,
      height: 56,
      borderRadius: radius.sm,
    },
    photoTexts: {
      flex: 1,
      gap: 2,
    },
    sectionTitle: {
      marginTop: spacing.xxl,
      marginBottom: spacing.md,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
    },
    gridItem: {
      flexGrow: 1,
      flexBasis: '45%',
    },
    result: {
      marginTop: spacing.xl,
      gap: spacing.lg,
    },
    estimating: {
      alignItems: 'center',
      gap: spacing.sm,
    },
    saveBox: {
      gap: spacing.sm,
    },
    skuBox: {
      gap: spacing.sm,
      marginBottom: spacing.lg,
    },
    cancel: {
      textAlign: 'center',
    },
  });
