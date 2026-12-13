---
title: "Don't Give Up on GitHub"
date: 2026-12-12 00:00:00 +0000
description: "How coding agents are changing the way we use Git, and what GitHub is doing about it."
tags: [Git, Software Engineering]
image: '/images/branch-updates.png'
---

It's a great time to be working in source-control.

For decades a fairly pedestrian discipline, source-control has recently been thrust into the limelight. The reason, as with most things these days, is AI; specifically, agentic coding. Whereas load on source-control systems was previously bounded by humans and their meaty fingers, now we have agents making code changes all the live-long day. GitHub report [an almost 5x increase](https://github.blog/engineering/architecture-optimization/building-git-infrastructure-for-agent-scale-development/) in the number of monthly pushes (roughly 700 million to 3.4 billion).

The pattern of those pushes has changed too: they are more concentrated in single repositories, spread across many more branches. GitHub figured out long ago how to scale writes across many repositories, but this emergent pattern has tickled some latent performance issues related to intra-repository load.

The whole thing culminated with an embarrassingly long GitHub outage in August 2026. GitHub [freely admitted](https://www.theregister.com/devops/2026/08/21/we-let-you-down-github-pledges-to-scale-up-before-developers-give-up/5291031) they just were not prepared for the load, and promised to do better. Since then, they have released a trilogy of articles detailing [Project Rubicon](https://github.blog/engineering/architecture-optimization/the-bridge-to-agent-scale-git-infrastructure/), their attempt at fixing things.

But the frontier labs, those ravenous standard-bearers of our industry, were not appeased. And what do you do when you have access to the most advanced intelligence known to man? Why, you build your own of course.

In fact, it seems you can't be taken seriously these days unless you've written your own version of GitHub. Cursor, OpenAI, Anthropic (to name but a few) have all released long-form articles detailing their own approaches. What's interesting is that they all attempt to solve the problem in slightly different ways.

This article takes a look at Project Rubicon, and assesses it against the frontier labs' offerings.

## A Git Primer

First, we need a quick refresher on the relevant parts of Git.

A Git repository is made up of a number of files, the contents of each file is called a *blob*.

A blob literally just contains file contents: no path, permissions, timestamps etc. That information is recorded in *trees*.

A tree is a directory listing; a structure from which to hang blobs.

A *commit* is a simple text file that really just points to the root tree at a moment in time.

All of the above components are Git Objects. They are all stored in the *object database* which itself is just a bunch of files on disk. Each object is immutable, and addressed by a hash of its contents (this is *content-addressable storage*, or CAS)

The actual code, as laid down on the filesystem, is a materialisation of these components. When you reference a different commit, the materialisation changes. It's a wonderfully elegant tool, that we take for granted.

But there is an inefficiency here. Consider the blobs; in the CAS object database they are referenced by a hash of their contents. Every update to a blob - even a single-byte change - results in a full copy of the blob with only a single-byte differing. Git's answer to this inefficiency is *packfiles*.

Periodically, and always before a fetch or push over the network, Git compresses the object database (not just blobs, but all the objects) into a packfile. Importantly, this is not just a single packfile per-repository, but a series of them, stacked atop one another, that are supplanted into the object database alongside 'loose' objects (i.e. those not yet part of a packfile)

Why not a single packfile per-repository? Because that in itself would be horribly inefficient: every time a client fetches a repository, they would need to pull the entire repository, albeit in packfile form. No, the packfiles must only contain the delta between what the client has, and what it is requesting.

This in itself raises a challenge. Due to the offline nature of Git repositories, each client can be in a completely different state. One might be a single commit ahead, another 100 commits behind. The delta must be calculated for each fetch and push. **A unique packfile is calculated for every fetch and push!**

There is one other element that is crucial to this discussion, and those are *refs*. Refs are pointers to the tip of a branch. Each ref points to a commit, for instance:

```sh
cat .git/refs/heads/main # main branch
69e9dd0e80bec0015cceccd9f03bf56ee6f7d6dc
```

Refs are not part of the object database, they are stored separately. They tell Git which commit to materialise for each branch (or tag), and they must be kept consistent.

![The main ref points to the newer commit. Each commit points to a root tree, and both trees share the unchanged LICENSE blob.](/images/git-primer.png)

That's the primer dispensed with, now we'll take a look at how GitHub handles all of this today.

### Commit & Push

When you commit code there are two operations that happen locally:

- The actual commit is created. Remember this is simply a text file that is stored in the object database.
- A ref (e.g. head of the main branch) is updated to point at that commit.

When you push that commit, essentially the same process needs to happen *on the server*:

- Ensure all of the objects are uploaded (including the commit text-file).
- Change the same ref (e.g. head of main) to point at that commit.

Except, this process doesn't just play out on a single server. It needs to be replicated for durability, and all of the targets of that replication must have a consistent view.

## GitHub Today - Spokes

For many years, GitHub have employed their [Spokes system](https://github.blog/engineering/infrastructure/stretching-spokes/) to handle this problem.

Spokes stores repository data across a number of replicas. Typically, each Git repository is stored across 5 replicas, each of which have a full copy.

When a client (i.e. you) initiates a `git push` they will hit one of these replicas, which is at that point designated the co-ordinator. The co-ordinator receives the packfile sent by the client and:

1. Streams it to all other replicas, who must each index it into their own object database.
2. Waits until a majority have done so, before communicating that it is safe to update the ref.

Co-ordinating updates consistently across distributed servers is *hard*, and GitHub employs a technique called a 3 Phase Commit (3PC). (This is a distributed systems technique that has nothing to do with a GitHub commit.)

One consequence of a 3PC is that the speed is limited by the slowest participating replica. Slowness can be caused by many things, such as load on the replica, or physical distance from the co-ordinator.

**Worse, while the 3PC is in-progress, a lock is held on the entire repository.** All subsequent commits must queue up behind the current one.

Clearly this hampers write throughput, but it also makes it difficult to scale reads: each new read-replica increases the likelihood of a slower 3PC.

## So What is GitHub Doing About It? Project Rubicon

Let's face it, Spokes does feel a bit...2010s.

Project Rubicon is an effort to completely revamp the data plane for the modern era.

The two fundamental steps of receiving a commit remain the same: store the objects durably, and then update the ref.

### Store the Objects

Let's say you are implementing a file-store, where each file is immutable and addressed by a hash. You need to handle infinite growth and multi-region replication, what do you choose? Object storage of course, S3 or GCS. Then let's say you work for a business owned by Microsoft, what do you choose? That's right - Azure Blob Storage!

That is exactly what GitHub are doing: moving the object database (blobs, trees, commits etc.) to Blob Storage. In this way they have separated the storage from the compute. This paves the way for all sorts of innovations.
### Minimising Co-ordination

Storing the objects on Azure means that GitHub could turn their attention to the other, trickier, challenge: updating the ref.

They have come up with something they call the [Ref-CAS](https://github.blog/engineering/architecture-optimization/inside-githubs-new-git-storage-architecture/): a replicated distributed log to record the ref changes. Crucially, each ref has its own log entry. Commits only wait on other commits to the same ref. **Gone is the repository-wide locking.**

The ref update still needs to be agreed upon by a quorum of hosts, but the hosts are now dealing *only* with the update: storage and compaction have been offloaded to separate tiers.

### The Result

Due to the separation of storage from compute, GitHub are now able to scale both reads and writes horizontally, by simply adding more compute.

And because of the drastically minimised contention on updating refs, they claim that they are able to handle over 7000 commits per second, *per repository*. Pretty impressive.

## The Competition

### Cursor

Cursor were the first off the mark. Mere weeks after the GitHub outage, they released [a blog post](https://cursor.com/blog/git-at-any-scale) detailing their new storage system - Continuity.

Cursor had also identified the 3PC as being the bottleneck, and also decided to use object storage (in this case S3). But their underlying approach is quite different.

In Continuity, as with Spokes, the first replica to receive the push becomes the co-ordinator. Its role here is to store the packfile locally *and* upload it to S3 as a Write-Ahead-Log (WAL) entry. It then re-points an index at that WAL entry. Both the WAL and the WAL index file are stored on S3, and they lean into S3's native compare-and-set functionality to ensure consistency.

As with GitHub, the read-replicas have been taken out of the write path, and so write throughput is improved. They are also eminently scalable, acting almost as read-through caches of the data in S3. Plus they only need to check a single key in S3 to know if the data they have is current.

But that single key cuts both ways: pushes to distinct branches still need to co-ordinate on that same index before they can become visible. A push to branch x still needs to wait on a push to branch y.

For my money, that's where Rubicon has the edge. In eradicating that repository-wide locking mechanism, GitHub are able to drive a much higher volume of write throughput.

![Spokes locks the repository, Rubicon updates the two branch refs separately, and Continuity publishes both through one shared index.](/images/branch-updates.png)

### OpenAI

Some months later, OpenAI announced their own attempt at a Git server - [Pando](https://openai.com/index/scaling-git-at-openai/).

It should be noted that this is not exactly a competitor to GitHub, as Pando is only intended for internal use at OpenAI, on their monorepo. That fact in itself has allowed the Pando team to make certain decisions that public-facing solutions could not.

For instance: given that nearly all of OpenAI's code is written by Agents, and Agents tend to only work on a single branch at a time - **why not forgo the repository-wide consistency altogether?** Pando does not promise readers a single point-in-time view of every branch, and instead only needs to co-ordinate pushes within branches.

They have also taken some liberties with packfiles. Recall that, traditionally, a new packfile is generated for each client fetch (it contains only the commits that the client does not already have, thus minimising network traffic). Well, on Pando, every client advertises `main` branch as the base, and packfiles are generated from there. This means that they can be easily re-used for the next client. Yes, there is the likelihood that some data will be re-sent, but the tradeoff is way less load on the Pando servers.

Pando have not published exact throughput stats, but you can bet that it'll be pretty impressive *for their particular use-case*.

### Anthropic

Anthropic get an honorary mention here for their new source-control system, [Scion](https://www.anthropic.com/research/redesigning-source-control). Why only honorary? Because Anthropic have dispensed with the Git protocol altogether. In a similar vein to OpenAI, they needed a system that suited *them*, and their Agentic-coding monorepo setup.

Git was made for a world where people worked offline, some of the time. But Anthropic have realised that, by definition, Agents are *always* online. In Git, clients make commits locally and then have a server reconcile those commits. In Scion, commits happen on the server, and creating one doesn't require moving a ref. Refs still exist, notably for main and release branches, but they are no longer the price of co-ordinating work.

## Conclusion

So what are we to do with all of this information, us mere mortals who just want a reliable source control system?

My first advice would be to *not* write your own. It is tempting, when one can vibe-code an iPhone app before breakfast, to believe that one is an infallible god of software engineering. But building and maintaining a source control system requires specialist knowledge and is not to be taken lightly.

Do you migrate away from GitHub, to Continuity or another provider? Maybe, but don't underestimate how long a source control migration takes. You would also lose access to the other things that the GitHub ecosystem provides (e.g. Actions). Hosting your own GitHub server is another option, but again that would involve a migration, and feels like undifferentiated heavy lifting to me.

GitHub still has too many outages, but perhaps we should give them some leeway. They are on the front line of adjusting to the same monumental changes that we all are, and have been forced to act under duress. I am reassured by Project Rubicon and am willing to give them a little longer to stabilise.

In summary: don't give up on GitHub.
