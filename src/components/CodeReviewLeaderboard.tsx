'use client';

import { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, Trophy, Medal, Award, Eye, ArrowUp, ArrowDown, CheckCircle2, XCircle, MessageSquare, GitPullRequest } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import type { CodeReviewMetrics, CodeReviewFetchProgress, ReviewState } from '@/lib/github-client';

interface CodeReviewLeaderboardProps {
  metrics: CodeReviewMetrics | null;
  isLoading: boolean;
  hasSelectedRepos: boolean;
  progress: CodeReviewFetchProgress | null;
}

type SortField = 'totalReviews' | 'prsReviewed' | 'approvals' | 'changesRequested' | 'comments';
type SortDirection = 'asc' | 'desc';

const REVIEW_STATE_CONFIG: Record<ReviewState, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  'APPROVED': { label: 'Approved', color: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400', icon: CheckCircle2 },
  'CHANGES_REQUESTED': { label: 'Changes Requested', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400', icon: XCircle },
  'COMMENTED': { label: 'Commented', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400', icon: MessageSquare },
};

export function CodeReviewLeaderboard({ metrics, isLoading, hasSelectedRepos, progress }: CodeReviewLeaderboardProps) {
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>('totalReviews');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const sortedData = useMemo(() => {
    if (!metrics) return [];
    const sorted = [...metrics.reviewers].sort((a, b) => {
      const multiplier = sortDirection === 'desc' ? -1 : 1;
      return (a[sortField] - b[sortField]) * multiplier;
    });
    return sorted;
  }, [metrics, sortField, sortDirection]);

  const handleSortClick = (field: SortField) => {
    if (field === sortField) {
      setSortDirection(d => d === 'desc' ? 'asc' : 'desc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Trophy className="h-5 w-5 text-yellow-500" />;
      case 2: return <Medal className="h-5 w-5 text-gray-400" />;
      case 3: return <Award className="h-5 w-5 text-amber-600" />;
      default: return <span className="text-sm font-bold text-muted-foreground">#{rank}</span>;
    }
  };

  const SortButton = ({ field, label }: { field: SortField; label: string }) => (
    <Button
      variant={sortField === field ? 'default' : 'outline'}
      size="sm"
      onClick={() => handleSortClick(field)}
      className="text-xs"
    >
      {label}
      {sortField === field && (
        sortDirection === 'desc'
          ? <ArrowDown className="h-3 w-3 ml-1" />
          : <ArrowUp className="h-3 w-3 ml-1" />
      )}
    </Button>
  );

  // Progress state
  if (progress) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <div className="text-5xl font-bold tracking-tight tabular-nums">
              {progress.completedPRs.toLocaleString()}
              {progress.totalPRs > 0 && progress.phase === 'fetching-reviews' && (
                <span className="text-2xl font-normal text-muted-foreground">
                  {' / '}{progress.totalPRs.toLocaleString()}
                </span>
              )}
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              {progress.phase === 'listing-prs' ? 'PRs found' : progress.phase === 'fetching-reviews' ? 'PRs scanned for reviews' : 'computing metrics'}
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              {progress.phase === 'computing' || progress.phase === 'listing-prs' ? (
                <div className="h-full w-full progress-bar-shimmer rounded-full" />
              ) : progress.totalPRs > 0 ? (
                <div
                  className="h-full progress-bar-shimmer rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${Math.max(2, (progress.completedPRs / progress.totalPRs) * 100)}%` }}
                />
              ) : (
                <div className="h-full w-full progress-bar-shimmer rounded-full" />
              )}
            </div>
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <div className="h-1.5 w-1.5 rounded-full bg-primary pulse-glow" />
              {progress.phase === 'listing-prs' ? (
                <span>
                  {progress.activeRepos && progress.activeRepos.length > 0 ? (
                    <>Listing PRs from <span className="font-medium text-foreground">{progress.activeRepos[0]}</span>
                      {progress.totalRepos && progress.totalRepos > 1 && (
                        <span className="text-muted-foreground"> ({progress.completedRepos}/{progress.totalRepos} repos done)</span>
                      )}
                    </>
                  ) : 'Listing merged PRs...'}
                </span>
              ) : progress.phase === 'fetching-reviews' ? (
                <span>Fetching review details...</span>
              ) : (
                <span>Computing review metrics...</span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Code Review Leaderboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center space-x-4 animate-pulse">
                <div className="w-8 h-8 bg-gray-300 dark:bg-gray-600 rounded-full"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-3/4"></div>
                  <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-1/2"></div>
                </div>
                <div className="w-12 h-4 bg-gray-300 dark:bg-gray-600 rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!hasSelectedRepos) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Code Review Leaderboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <GitPullRequest className="mx-auto h-12 w-12 text-muted-foreground/40 mb-4" />
            <h3 className="text-lg font-medium mb-2">Select repositories to view code review leaderboard</h3>
            <p className="text-sm text-muted-foreground">
              Choose one or more repositories above to see who is reviewing the most PRs.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!metrics || metrics.reviewers.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Code Review Leaderboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <GitPullRequest className="mx-auto h-12 w-12 text-muted-foreground/40 mb-4" />
            <h3 className="text-lg font-medium mb-2">No reviews found</h3>
            <p className="text-sm text-muted-foreground">
              No code reviews were found in the selected repositories and time range.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Code Review Leaderboard
            <Badge variant="secondary">
              {metrics.reviewers.length} {metrics.reviewers.length === 1 ? 'reviewer' : 'reviewers'}
            </Badge>
            <Badge variant="outline" className="text-xs">
              {metrics.totalReviewsAnalyzed} reviews across {metrics.totalPRsWithReviews} PRs
            </Badge>
          </CardTitle>
          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-xs text-muted-foreground mr-1">Sort:</span>
            <SortButton field="totalReviews" label="Reviews" />
            <SortButton field="prsReviewed" label="PRs" />
            <SortButton field="approvals" label="Approvals" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {sortedData.map((entry, index) => {
          const rank = index + 1;
          return (
            <Collapsible key={entry.username}>
              <div className={cn(
                "rounded-lg border transition-all duration-200 hover:shadow-md",
                rank <= 3 ? "bg-gradient-to-r from-primary/5 to-transparent" : "",
              )}>
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full p-4 h-auto justify-start hover:bg-transparent"
                    onClick={() => setExpandedUser(expandedUser === entry.username ? null : entry.username)}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center justify-center w-10 h-10">
                          {getRankIcon(rank)}
                        </div>
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={entry.avatarUrl} alt={entry.username} />
                          <AvatarFallback>
                            {entry.username.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="text-left">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold">{entry.username}</h3>
                            {rank <= 3 && (
                              <Badge variant={rank === 1 ? 'default' : rank === 2 ? 'secondary' : 'outline'} className="text-xs">
                                {rank === 1 ? '🥇 Top Reviewer' : rank === 2 ? '🥈 Reviewer' : '🥉 Reviewer'}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <GitPullRequest className="h-3 w-3" />
                              {entry.prsReviewed} PRs
                            </span>
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3 text-green-500" />
                              {entry.approvals}
                            </span>
                            <span className="flex items-center gap-1">
                              <XCircle className="h-3 w-3 text-amber-500" />
                              {entry.changesRequested}
                            </span>
                            <span className="flex items-center gap-1">
                              <MessageSquare className="h-3 w-3 text-blue-500" />
                              {entry.comments}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="text-right">
                          <div className="text-2xl font-bold text-primary">
                            {entry.totalReviews}
                          </div>
                          <div className="text-xs text-muted-foreground">reviews</div>
                        </div>
                        {expandedUser === entry.username ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                  </Button>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  {expandedUser === entry.username && (
                    <div className="px-4 pb-4 border-t">
                      <div className="pt-4">
                        <h4 className="font-medium mb-3 flex items-center gap-2">
                          <Eye className="h-4 w-4" />
                          Recent Reviews
                        </h4>
                        <div className="space-y-3 max-h-80 overflow-y-auto">
                          {entry.recentReviews.length > 0 ? (
                            entry.recentReviews.map((review, i) => {
                              const stateConfig = REVIEW_STATE_CONFIG[review.state];
                              const StateIcon = stateConfig.icon;
                              return (
                                <div key={`${review.prNumber}-${review.state}-${i}`} className="group flex items-start space-x-3 p-3 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors">
                                  <StateIcon className={cn("h-4 w-4 mt-1 flex-shrink-0",
                                    review.state === 'APPROVED' ? 'text-green-500' :
                                    review.state === 'CHANGES_REQUESTED' ? 'text-amber-500' :
                                    'text-blue-500'
                                  )} />
                                  <div className="flex-1 min-w-0">
                                    <p className="font-medium text-sm leading-relaxed mb-2">
                                      {review.prTitle}
                                    </p>
                                    <div className="flex items-center flex-wrap gap-2 text-xs text-muted-foreground">
                                      <Badge variant="outline" className={cn("text-xs", stateConfig.color)}>
                                        {stateConfig.label}
                                      </Badge>
                                      <Badge variant="outline" className="text-xs">
                                        {review.repo}
                                      </Badge>
                                      <span>by {review.prAuthor}</span>
                                      <span>
                                        {new Date(review.submittedAt).toLocaleDateString()}
                                      </span>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-auto p-0 text-xs text-primary hover:text-primary/80 opacity-0 group-hover:opacity-100 transition-opacity"
                                        onClick={() => window.open(review.prUrl, '_blank')}
                                      >
                                        <ExternalLink className="h-3 w-3 mr-1" />
                                        View PR
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-sm text-muted-foreground">No review details available</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </CollapsibleContent>
              </div>
            </Collapsible>
          );
        })}
      </CardContent>
    </Card>
  );
}
