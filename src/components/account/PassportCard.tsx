import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { localDay } from '../../config/dates';
import { readAvatarSource } from '../../data/profile';
import {
  MAX_NICKNAME_LENGTH,
  MAX_SIGNATURE_LENGTH,
  type ProfileDraft,
  type TravelerProfile,
} from '../../data/profile';
import { readableError } from '../../pages/account/useArchiveData';
import styles from './PassportCard.module.css';

/**
 * 旅行者护照卡（V1-12）：个人档案的展示与编辑。
 * 没有账号系统——这是「这台设备上的旅行者」的本地档案，
 * 保存走档案仓储（localStorage，头像先压缩），失败就地提示、绝不假报成功。
 */

export interface PassportCardProps {
  profile: TravelerProfile | undefined;
  error?: string;
  onSave: (draft: ProfileDraft) => Promise<TravelerProfile>;
}

function DefaultAvatar() {
  return (
    <svg className={styles.defaultAvatar} viewBox="0 0 96 96" aria-hidden="true">
      <circle cx="48" cy="48" r="44" className={styles.defaultAvatarRing} />
      <circle cx="48" cy="48" r="34" className={styles.defaultAvatarInner} />
      <path className={styles.defaultAvatarNeedle} d="M48 20 L55 48 L48 76 L41 48 Z" />
      <path className={styles.defaultAvatarNeedleBack} d="M20 48 L48 41 L76 48 L48 55 Z" />
      <circle cx="48" cy="48" r="4" className={styles.defaultAvatarPivot} />
    </svg>
  );
}

export function PassportCard({ profile, error, onSave }: PassportCardProps) {
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState('');
  const [signature, setSignature] = useState('');
  const [pendingAvatar, setPendingAvatar] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // 每次选择/移除/取消/重开编辑都递增；过期的校验结果不得覆盖更新的选择。
  const selectionEpochRef = useRef(0);

  useEffect(() => {
    if (!pendingAvatar) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(pendingAvatar);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pendingAvatar]);

  const startEdit = () => {
    selectionEpochRef.current += 1;
    setValidating(false);
    setNickname(profile?.nickname ?? '');
    setSignature(profile?.signature ?? '');
    setPendingAvatar(null);
    setRemoveAvatar(false);
    setSaveError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    selectionEpochRef.current += 1;
    setValidating(false);
    setEditing(false);
    setPendingAvatar(null);
    setRemoveAvatar(false);
    setSaveError(null);
  };

  const pickAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    // 允许重复选择同一个文件也能触发 change。
    event.target.value = '';
    if (!file) return;
    const epoch = ++selectionEpochRef.current;
    setValidating(true);
    // 选中即校验格式与体积（不解码），问题文件在保存前就被拦下。
    // 校验期间禁用保存，避免「校验未完成就点保存」把头像静默丢掉。
    void readAvatarSource(file)
      .then(() => {
        if (epoch !== selectionEpochRef.current) return;
        setPendingAvatar(file);
        setRemoveAvatar(false);
        setSaveError(null);
      })
      .catch((caught: unknown) => {
        if (epoch !== selectionEpochRef.current) return;
        setPendingAvatar(null);
        setSaveError(readableError(caught, '头像文件无效，请重新选择。'));
      })
      .finally(() => {
        if (epoch === selectionEpochRef.current) setValidating(false);
      });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave({
        nickname,
        signature,
        avatar: pendingAvatar ? pendingAvatar : removeAvatar ? null : undefined,
      });
      setEditing(false);
      setPendingAvatar(null);
      setRemoveAvatar(false);
    } catch (caught: unknown) {
      setSaveError(readableError(caught, '保存个人档案失败，请重试。'));
    } finally {
      setSaving(false);
    }
  };

  const avatarSrc = previewUrl ?? (removeAvatar ? null : (profile?.avatar?.dataUrl ?? null));

  return (
    <section className={styles.passport} aria-label="旅行者个人档案">
      <div className={styles.passportPaper}>
        <header className={styles.passportHead}>
          <p className={styles.passportKicker}>TRAVELER'S ARCHIVE · 本机旅行者档案</p>
          {!editing ? (
            <button type="button" className={styles.editStamp} onClick={startEdit}>
              编辑档案
            </button>
          ) : null}
        </header>

        {!editing ? (
          <div className={styles.passportBody}>
            <span className={styles.avatarWrap}>
              {avatarSrc ? (
                <img className={styles.avatar} src={avatarSrc} alt="旅行者头像" />
              ) : (
                <DefaultAvatar />
              )}
            </span>

            <div className={styles.fields}>
              <p className={styles.nickname}>{profile?.nickname ?? ''}</p>
              <p className={styles.signature}>
                {profile?.signature ? `“${profile.signature}”` : '这位旅行者还没有留下签名。'}
              </p>
              <dl className={styles.meta}>
                <div>
                  <dt>旅行者编号</dt>
                  <dd>{profile?.travelerNo ?? '…'}</dd>
                </div>
                <div>
                  <dt>档案建立</dt>
                  <dd>{profile ? localDay(profile.createdAt) : '…'}</dd>
                </div>
              </dl>
            </div>

            <p className={styles.localNote}>档案仅保存在当前浏览器，未登录、未上云。</p>
          </div>
        ) : (
          <form className={styles.editForm} onSubmit={(event) => void submit(event)}>
            <div className={styles.editRow}>
              <span className={styles.avatarWrap}>
                {avatarSrc ? (
                  <img className={styles.avatar} src={avatarSrc} alt="旅行者头像预览" />
                ) : (
                  <DefaultAvatar />
                )}
              </span>
              <div className={styles.avatarActions}>
                <button
                  type="button"
                  className={styles.ghostButton}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {pendingAvatar ? '重新选择头像' : '更换头像'}
                </button>
                {(profile?.avatar || pendingAvatar) && !removeAvatar ? (
                  <button
                    type="button"
                    className={styles.ghostButton}
                    onClick={() => {
                      selectionEpochRef.current += 1;
                      setValidating(false);
                      setPendingAvatar(null);
                      setRemoveAvatar(true);
                    }}
                  >
                    移除头像
                  </button>
                ) : null}
                <p className={styles.fieldHint}>
                  支持 JPEG / PNG / WebP，不超过 2 MB，保存时自动压缩到 256px。
                </p>
                {pendingAvatar ? <p className={styles.fieldHint}>已选择：{pendingAvatar.name}</p> : null}
                <input
                  ref={fileInputRef}
                  className={styles.fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={pickAvatar}
                  aria-label="选择头像图片"
                />
              </div>
            </div>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>昵称</span>
              <input
                className={styles.input}
                value={nickname}
                maxLength={MAX_NICKNAME_LENGTH}
                onChange={(event) => setNickname(event.target.value)}
                placeholder="旅途记录者"
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>个性签名</span>
              <textarea
                className={styles.textarea}
                value={signature}
                maxLength={MAX_SIGNATURE_LENGTH}
                rows={2}
                onChange={(event) => setSignature(event.target.value)}
                placeholder="写一句想对旅途说的话"
              />
            </label>

            {saveError ? (
              <p className={styles.formError} role="alert">
                {saveError}
              </p>
            ) : null}

            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryButton} disabled={saving || validating}>
                {saving ? '正在保存…' : '保存档案'}
              </button>
              <button type="button" className={styles.ghostButton} onClick={cancelEdit} disabled={saving}>
                取消
              </button>
            </div>
          </form>
        )}

        {error ? (
          <p className={styles.loadError} role="status">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
