package com.jobfitresume.job.dto;

import java.util.UUID;

/** A citation to user-provided profile data supporting a detected requirement. */
public class EvidenceSourceDto {
    private String recordType;
    private UUID recordId;
    private String label;
    private String excerpt;

    public EvidenceSourceDto() { }
    public EvidenceSourceDto(String recordType, UUID recordId, String label, String excerpt) {
        this.recordType = recordType;
        this.recordId = recordId;
        this.label = label;
        this.excerpt = excerpt;
    }
    public String getRecordType() { return recordType; }
    public void setRecordType(String recordType) { this.recordType = recordType; }
    public UUID getRecordId() { return recordId; }
    public void setRecordId(UUID recordId) { this.recordId = recordId; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public String getExcerpt() { return excerpt; }
    public void setExcerpt(String excerpt) { this.excerpt = excerpt; }
}
