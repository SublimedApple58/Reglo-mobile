/**
 * Componenti base del design system v2 (plans/design-system/001, fase 2;
 * docs/design-system.md §V2). Copia 1:1 di Airbnb (§V2.0): nero `#222`, raggi 20/24/12, ombra
 * morbida solo su ciò che si tocca o sta sopra il fondo (§V2.6). Gli omonimi
 * clay restano finché le schermate non sono migrate (fase 5).
 */
export { PressableScale } from './PressableScale';
export { Button } from './Button';
export { IconButton } from './IconButton';
export { CloseX } from './CloseX';
export { Segmented } from './Segmented';
export { SkeletonPulse, Bone, SkText, SkSectionTitle, SkFaces, SkRow, SkRows, SkCard, SkHero, SkListSection, SkThumbRow, SkThumbRows, SkThumbSection, SkActionCard, SkNoticeRow, SkListCard, SkDetailRows, SkRowCard, SkPill, SkStatBox, SkCtaRow, SkPickRow, SkPickRows, SkPickDay, SkField, SkInfoPair, SkInvite, SkOfferMoment, SkStatRow, SkBigNumber, SkBars, SkCover, SkToggleRow, SkSegmented, SkSettingRows, SkPhotoGrid, SkStudentAvailability, SkHomePrimary, SkRail, SkGuideDone, SkGuideUpcoming, SkEmptyMoment, useBonesShape, SkRowCards, SkStatSection } from './Skeleton';
export { Card } from './Card';
export { RowCard } from './RowCard';
export { BackArrow, BACK_ARROW_HIT } from './BackArrow';
export { ConfettiBurst, Moment, MomentBody, MomentPill, MOMENT_ART, MOMENT_FACE, SchoolLine, SchoolMark } from './Moment';
export { ENROLL_PHASES, PhaseBars, phaseLabel } from './PhaseBars';
export { FormSheet } from './FormSheet';
export { ChoiceRow } from './ChoiceRow';
export { BusyLabel, LoadingDots } from './LoadingDots';
export { V2_NATIVE_HEADER } from './nativeHeader';
export { ZoomCard, ZoomDetail, ZoomHero, ZOOM_DETAIL_OPTIONS, listReveal, useZoomGeometry } from './zoom';
export { useReveal, useCascade, FadeInView, Cascade, CascadeItem } from './reveal';
export { SectionHeader, Carousel } from './Section';
export { PhotoLabel } from './PhotoLabel';
export { ProfileHeroCard } from './ProfileHeroCard';
export type { HeroStat } from './ProfileHeroCard';
export { ListSection, ListRow } from './List';
export { TabPage } from './TabPage';
export { Face } from './Face';
export { Toggle } from './Toggle';
export { LineIcon, LINE_ICON_NAMES } from './LineIcon';
export type { LineIconName } from './LineIcon';
export { SummaryPill } from './SummaryPill';
export type { SummaryPillItem } from './SummaryPill';
export { InfoPair, INFO_PAIR_BG } from './InfoPair';
export type { InfoPairItem } from './InfoPair';
export { Checkbox } from './Checkbox';
export { StatBox } from './StatBox';
export type { StatBoxItem } from './StatBox';
export { TextField, FieldGroup, FieldNote, SelectField, PasswordReveal } from './TextField';
export type { FieldPosition } from './TextField';
export { TextLink } from './TextLink';
export { Radio } from './Radio';
export { PushPage } from './PushPage';
export { ToggleRow, ValueRow, Stepper, StepperRow, SearchField } from './SettingRows';
export { MonthsCalendar, CalendarWeekHeader, useScrollToDay, CALENDAR_WEEKDAYS as V2_CALENDAR_WEEKDAYS, isoDay, todayIso, monthHeadHeight, CALENDAR_ROW } from './MonthsCalendar';
export type { CalendarSelection } from './MonthsCalendar';
export { ChoiceChips } from './ChoiceChips';
export { PickRow, PickList } from './PickRow';
export { EmptyState } from './EmptyState';
export { Capsules, FilterPills, NewDot } from './Capsules';
export { FilterPager, FILTER_PILLS_ROW } from './FilterPager';
export { HeaderFade, HEADER_FADE } from './HeaderFade';
export { EvaluationHero, EvaluationRow, SheetHero, evaluationAverage, evaluationHeadline, formatScore, weakestFirst } from './Evaluation';
export { GrowIn } from './GrowIn';
export { SwapText } from './SwapText';
export { PlusGlyph } from './PlusGlyph';
export { EmptyMoment } from './EmptyMoment';
