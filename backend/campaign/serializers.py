from rest_framework import serializers


class CsvUploadSerializer(serializers.Serializer):
    file = serializers.FileField()

    def validate_file(self, value):
        if not value.name.lower().endswith(".csv"):
            raise serializers.ValidationError("Only .csv files are supported.")
        if value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("CSV file size must be under 5 MB.")
        return value


class RecipientItemSerializer(serializers.Serializer):
    name = serializers.CharField(allow_blank=True)
    email = serializers.CharField(allow_blank=True)


class SendCampaignSerializer(serializers.Serializer):
    recipients = RecipientItemSerializer(many=True, allow_empty=False)
