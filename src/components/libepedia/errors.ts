import type { TranslationKey } from '@/i18n';
import { LIBEPEDIA_ERROR, libepediaErrorCode } from '@/utils/libepedia';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/** Localized message for a LibePedia repository failure. */
export function libepediaErrorMessage(t: Translate, error: unknown): string {
  switch (libepediaErrorCode(error)) {
    case LIBEPEDIA_ERROR.conflict:
      return t('libepedia.conflictBody');
    case LIBEPEDIA_ERROR.titleTaken:
      return t('libepedia.titleTaken');
    case LIBEPEDIA_ERROR.titleInvalid:
      return t('libepedia.titleInvalid');
    case LIBEPEDIA_ERROR.notAllowed:
      return t('libepedia.privateProfileNotice');
    case LIBEPEDIA_ERROR.protectedPage:
      return t('libepedia.protectedNotice');
    case LIBEPEDIA_ERROR.tooLong:
      return t('libepedia.inputTooLong');
    case LIBEPEDIA_ERROR.notFound:
      return t('libepedia.notFoundBody', { title: '' });
    default:
      return t('libepedia.saveFailed');
  }
}
