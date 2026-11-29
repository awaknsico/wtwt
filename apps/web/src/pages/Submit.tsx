import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '@/api/client';
import { useAuth } from '@/hooks/useAuth';
import { extractVideoId } from '@/utils/youtube';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

export default function Submit() {
  const { isAuthenticated } = useAuth();
  const [title, setTitle] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [format, setFormat] = useState('short');
  const [ipType, setIpType] = useState('copyright_owner');
  const [description, setDescription] = useState('');
  const [proofNotes, setProofNotes] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-wtwt-text">Submit a Film</h1>
        <p className="text-sm text-wtwt-muted">
          Sign in to submit your film for editorial curation.
        </p>
        <Link to="/login">
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (!extractVideoId(youtubeUrl)) {
      setErrorMsg('Please enter a valid YouTube video URL.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/submissions', {
        method: 'POST',
        body: {
          title,
          youtube_url: youtubeUrl,
          format,
          ip_type: ipType,
          description,
          proof_notes: proofNotes,
        },
      });
      setStatusMsg('Submission received! Our editorial team will review it shortly.');
      setTitle('');
      setYoutubeUrl('');
      setDescription('');
      setProofNotes('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-wtwt-text">Submit a Film</h1>
        <p className="text-sm text-wtwt-muted">
          Filmmakers and rights holders can submit YouTube-hosted films for curation.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-wtwt-error/40 bg-wtwt-error/10 px-3 py-2 text-xs text-wtwt-error">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="rounded-lg border border-wtwt-green/40 bg-wtwt-green/10 px-3 py-2 text-xs text-wtwt-success">
              {statusMsg}
            </div>
          )}

          <Input
            label="Film Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Lagos After Dark"
          />

          <Input
            label="YouTube URL"
            required
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-wtwt-text">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full h-10 rounded-lg border border-wtwt-border bg-wtwt-dark px-3 text-sm text-wtwt-text"
              >
                <option value="short">Short Film</option>
                <option value="feature">Feature</option>
                <option value="series">Series</option>
                <option value="documentary">Documentary</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-wtwt-text">IP Provenance</label>
              <select
                value={ipType}
                onChange={(e) => setIpType(e.target.value)}
                className="w-full h-10 rounded-lg border border-wtwt-border bg-wtwt-dark px-3 text-sm text-wtwt-text"
              >
                <option value="copyright_owner">Copyright Owner</option>
                <option value="exclusive_license">Exclusive License</option>
                <option value="creative_commons">Creative Commons</option>
                <option value="public_domain_curator">Public Domain</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-wtwt-text">Synopsis</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-wtwt-border bg-wtwt-dark p-3 text-sm text-wtwt-text"
              placeholder="Brief synopsis, cast, and festival history..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-wtwt-text">
              Rights / Proof Notes
            </label>
            <textarea
              rows={2}
              value={proofNotes}
              onChange={(e) => setProofNotes(e.target.value)}
              className="w-full rounded-lg border border-wtwt-border bg-wtwt-dark p-3 text-sm text-wtwt-text"
              placeholder="License link or verification details..."
            />
          </div>

          <Button type="submit" isLoading={submitting} className="w-full">
            Submit for Review
          </Button>
        </form>
      </Card>
    </div>
  );
}
